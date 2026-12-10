#define NAPI_VERSION 8
#include <node_api.h>
#define XXH_INLINE_ALL
#include "xxhash.h"
#include <array>
#include <cstdint>
#include <cstring>

namespace {
// IEEE CRC-32, reflected. No platform-specific zlib dependency.
constexpr auto crcTable() {
    std::array<uint32_t, 256> table{};
    for (unsigned i = 0; i < table.size(); ++i) {
        uint32_t v = i;
        for (int j = 0; j < 8; ++j)
            v = (v >> 1) ^ ((v & 1) ? 0xedb88320u : 0u);
        table[i] = v;
    }
    return table;
}

uint32_t checksum(const uint8_t* data, unsigned size) {
    static constexpr auto table = crcTable();
    uint32_t crc = 0xffffffffu;
    for (unsigned i = 0; i < size; ++i)
        crc = table[(crc ^ data[i]) & 255] ^ (crc >> 8);
    return ~crc;
}

bool valid(const char* prefix) {
    for (int i = 0; i < 32; ++i) {
        const char c = prefix[i];
        if (!(('0' <= c && c <= '9') || ('A' <= c && c <= 'Z') ||
              ('a' <= c && c <= 'z'))) return false;
    }
    return true;
}

napi_value suffix(napi_env env, napi_callback_info info) {
    napi_value arg = nullptr;
    size_t argc = 1, length = 0;
    char input[37]; // Room for 32 ASCII bytes, one extra UTF-8 character and NUL.
    if (napi_get_cb_info(env, info, &argc, &arg, nullptr, nullptr) != napi_ok ||
        argc != 1 || napi_get_value_string_utf8(env, arg, input, sizeof(input), &length) != napi_ok ||
        length != 32 || !valid(input)) {
        napi_throw_type_error(env, nullptr, "Expected a 32-character ASCII alphanumeric CUID prefix");
        return nullptr;
    }
    uint8_t data[32 + 5 * 5];
    std::memcpy(data, input, 32);
    std::memset(data + 32, 0xff, 5);
    unsigned end = 37;
    uint64_t state = 0xff;
    constexpr unsigned shifts[] = {8, 0, 1, 7};
    for (unsigned i = 0; i < 4; ++i) {
        const uint64_t hash = (i == 0 || i == 3) ? checksum(data, end) : XXH32(data, end, 0);
        state ^= hash << shifts[i];
        for (unsigned j = 0; j < 5; ++j) data[end++] = uint8_t(state >> (8 * j));
    }
    constexpr char alphabet[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    uint64_t bits = 0;
    for (unsigned i = end - 5; i < end; ++i) bits = (bits << 8) | data[i];
    char output[8];
    for (unsigned i = 0; i < 8; ++i) output[i] = alphabet[(bits >> (35 - 5 * i)) & 31];
    napi_value result;
    if (napi_create_string_latin1(env, output, sizeof(output), &result) != napi_ok) return nullptr;
    return result;
}
}

NAPI_MODULE_INIT() {
    const napi_property_descriptor method = {"cuidSuffix", nullptr, suffix, nullptr,
        nullptr, nullptr, napi_default, nullptr};
    if (napi_define_properties(env, exports, 1, &method) != napi_ok) return nullptr;
    return exports;
}
