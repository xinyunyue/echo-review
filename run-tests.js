'use strict'
const fs=require('node:fs')
const full=fs.existsSync('data')
console.log(full?'使用本地教学数据执行完整测试':'未准备行情，仅执行基础测试。完整测试请先运行 npm run samples')
const command=require('./package.json').scripts[full?'test:full':'test:basic']
const res=require('node:child_process').spawnSync(process.execPath,command.split(' ').slice(1),{stdio:'inherit'})
process.exitCode=res.status??1
