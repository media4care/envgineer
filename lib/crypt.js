"use strict";
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (Object.hasOwnProperty.call(mod, k)) result[k] = mod[k];
    result["default"] = mod;
    return result;
};
Object.defineProperty(exports, "__esModule", { value: true });
var fs = __importStar(require("fs"));
var crypto = __importStar(require("crypto"));
var ALGORITHM = "aes-256-cbc";
var IV_LENGTH = 16;
function encryptValue(value, key) {
    var nonce = crypto.randomBytes(IV_LENGTH);
    var cipher = crypto.createCipheriv(ALGORITHM, key, nonce);
    var blocks = [nonce];
    blocks.push(cipher.update(value, "utf8"));
    blocks.push(cipher.final());
    var concat = Buffer.concat(blocks);
    return concat.toString("base64");
}
function decryptValue(value, key) {
    var concat = Buffer.from(value, "base64");
    var nonce = concat.slice(0, IV_LENGTH);
    var crypt = concat.slice(IV_LENGTH, concat.length);
    var cipher = crypto.createDecipheriv(ALGORITHM, key, nonce);
    var blocks = [];
    blocks.push(cipher.update(crypt, "binary", "utf8"));
    blocks.push(cipher.final("utf8"));
    return blocks.join("");
}
// read env file line by line, apply a transformation
// to every non-comment line and return result
function processEnvFile(filename, xform) {
    return fs.readFileSync(filename, "utf-8").split("\n").map(function (line) {
        line = line.trim();
        if (line.length === 0 || line[0] === "#")
            return line;
        var results = /^([\w.-]+)\s*=\s*(.*)?\s*$/.exec(line);
        if (!results)
            throw new Error("Couldn't parse line: " + line);
        var key = results[1], val = results[2];
        if (val === undefined)
            return line;
        return key + "=" + xform(key, val);
    });
}
function passphraseToKey(passphrase) {
    return crypto.createHash("sha256").update(passphrase).digest();
}
;
function encryptFile(envFile, cryptFile, passphrase) {
    var oldDict = {};
    if (fs.existsSync(cryptFile))
        processEnvFile(cryptFile, function (k, v) { return oldDict[k] = v; });
    var key = passphraseToKey(passphrase);
    var result = processEnvFile(envFile, function (k, v) {
        var old = oldDict[k];
        // preserve value in crypt file if it hasn't changed
        if (old && decryptValue(old, key) === v)
            return old;
        else
            return encryptValue(v, key);
    });
    fs.writeFileSync(cryptFile, result.join("\n"));
}
exports.encryptFile = encryptFile;
function decryptFile(cryptFile, envFile, passphrase) {
    var key = passphraseToKey(passphrase);
    var result = processEnvFile(cryptFile, function (k, v) {
        var dec = decryptValue(v, key);
        if (!dec)
            throw new Error("Couldn't decrypt line " + k + "=" + v);
        return dec;
    });
    fs.writeFileSync(envFile, result.join("\n"));
}
exports.decryptFile = decryptFile;
