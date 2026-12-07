#!/usr/bin/env node
"use strict";
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (Object.hasOwnProperty.call(mod, k)) result[k] = mod[k];
    result["default"] = mod;
    return result;
};
Object.defineProperty(exports, "__esModule", { value: true });
var readline = __importStar(require("readline"));
var readline_sync_1 = require("readline-sync");
var crypt_1 = require("./crypt");
var argv = process.argv.slice(2);
if (["e", "encrypt"].includes(argv[0]) && argv.length === 2) {
    readPassword()
        .then(function (pass) { return crypt_1.encryptFile(".env", argv[1], pass); })
        .catch(handleError);
}
else if (["d", "decrypt"].includes(argv[0]) && argv.length === 2) {
    readPassword()
        .then(function (pass) { return crypt_1.decryptFile(argv[1], ".env", pass); })
        .catch(handleError);
}
else {
    help();
    process.exit(1);
}
function help() {
    console.log("\nenvgineer: Pragmatic secrets management via encrypted .env files\n\nUsage: envgineer e/encrypt <crypt>      encrypts .env to <crypt>\n       envgineer d/decrypt <crypt>      decrypts <crypt> to .env\n\nThe passphrase will be read from the terminal or can be piped to\nenvgineer if used in a script: echo secret123 | envgineer ...\n\nIf upon encryption the target cryptfile already exists, unchanged\nencrypted entries will be preserved to allow for simple auditing\ne.g. using git diff.\n");
}
function handleError(error) {
    console.error(error.message);
    process.exit(1);
}
function readPassword() {
    return new Promise(function (resolve) {
        if (process.stdin.isTTY) {
            resolve(readline_sync_1.question("Password: ", { hideEchoBack: true }));
        }
        else {
            readline
                .createInterface({ input: process.stdin })
                .on("line", function (pass) { return resolve(pass); });
        }
    });
}
