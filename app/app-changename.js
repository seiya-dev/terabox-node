#!/usr/bin/env node

import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import Argv from './module-argv.js';
import TeraBoxApp from 'terabox-api';
import { cuidSuffix } from './native-cuid/index.mjs';
import {
    loadYaml,
    selectAccount,
    showAccountInfo,
} from './module-helper.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const config = loadYaml(path.resolve(__dirname, './.config.yaml'));
const meta = loadYaml(path.resolve(__dirname, '../package.json'));

function md5Hex(str) {
    return createHash('md5').update(str).digest('hex');
}

function getCuid() {
    const androidId = '1000000000000001';
    
    const prefix = md5Hex('com.baidu' + androidId);
    return `${prefix}|V${cuidSuffix(prefix)}`;
}

function getPSign(devuid, pp3 = 'dubox'){
    const preSign = md5Hex(devuid + 'android' + pp3);
    return md5Hex(preSign + pp3);
}

// init app
let app = {};
console.log(`[INFO] ${meta.name_ext} v${meta.version} (ChangeName Module)`);

const yargs = new Argv(config, ['a']);
yargs.addArgv({
    n: {
        alias: 'name',
        describe: 'New account name (defaults to the selected account key in .config.yaml)',
        type: 'string',
        requiresArg: true,
        coerce(value) {
            if (!value.trim()) throw new Error('Account name cannot be empty');
            return value;
        },
    },
});
if(yargs.getArgv('help')){
    yargs.showHelp();
    process.exit();
}

(async () => {
    try{
        await startApiSequence();
    }
    catch(error){
        console.error(error);
    }
})();

async function startApiSequence(){
    if(!config.accounts){
        console.error('[ERROR] Accounts not set!');
        return;
    }

    let cur_acc;
    if(yargs.getArgv('a')){
        cur_acc = config.accounts[yargs.getArgv('a')];
    }
    else{
        cur_acc = await selectAccount(config);
    }
    
    app = new TeraBoxApp(cur_acc);
    
    const acc_check = await app.checkLogin();
    if(acc_check.errno !== 0){
        console.error('[ERROR] "ndus" cookie is BAD!');
        return;
    }
    
    await showAccountInfo(app);
    console.log();
    
    const cur_name = yargs.getArgv('name') ?? yargs.getArgv('a')
        ?? Object.keys(config.accounts).find(key => config.accounts[key] === cur_acc);
    
    const cuid = getCuid();
    const psign = getPSign(cuid);
    
    const post_params = new URLSearchParams({
        'client': 'android',
        'pass_version': '2.0',
        'devuid': cuid,
        'psign': psign,
        'uname': cur_name,
    }).toString();
    
    const changeName = await app.doReq('/passport/account/modify', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: post_params,
    });
    
    console.log(changeName);
    
    if(changeName.code == 0){
        console.log(`Name canged to: ${cur_name}`);
    }
}
