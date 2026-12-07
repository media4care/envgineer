const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const entrypoint = path.resolve(__dirname, '../lib/index.js');
const password = 'synthetic-legacy-password';
const legacyCiphertext = "# Synthetic legacy fixture\nKNOWN=AAECAwQFBgcICQoLDA0OD8qV1uwqp528Rc8w71g1AO4=\n";
const legacyPlaintext = '# Synthetic legacy fixture\nKNOWN=AAAA\n';

function inTemporaryDirectory(run) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'envgineer-test-'));
  try {
    run(directory);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

function cli(directory, action, passphrase = password) {
  const result = spawnSync(process.execPath, [entrypoint, action, 'fixture.crypt'], {
    cwd: directory,
    input: `${passphrase}\n`,
    encoding: 'utf8',
    timeout: 5000,
    env: { PATH: process.env.PATH, HOME: directory, TMPDIR: directory },
  });
  assert.ifError(result.error);
  return result;
}

function assertSuccess(result) {
  assert.equal(result.status, 0, result.stderr);
}

for (const [encrypt, decrypt] of [['e', 'd'], ['encrypt', 'decrypt']]) {
  test(`CLI ${encrypt}/${decrypt} round-trips synthetic values`, () => {
    inTemporaryDirectory(directory => {
      const plaintext = '# Synthetic values\nFIRST=alpha=beta\nSECOND=two words\n';
      fs.writeFileSync(path.join(directory, '.env'), plaintext);
      assertSuccess(cli(directory, encrypt));
      const ciphertext = fs.readFileSync(path.join(directory, 'fixture.crypt'), 'utf8');
      assert.ok(!ciphertext.includes('alpha=beta'));
      assert.ok(!ciphertext.includes('two words'));
      fs.unlinkSync(path.join(directory, '.env'));
      assertSuccess(cli(directory, decrypt));
      assert.equal(fs.readFileSync(path.join(directory, '.env'), 'utf8'), plaintext);
    });
  });
}

test('CLI decodes a fixed legacy AES-256-CBC/SHA-256 fixture', () => {
  inTemporaryDirectory(directory => {
    fs.writeFileSync(path.join(directory, 'fixture.crypt'), legacyCiphertext);
    assertSuccess(cli(directory, 'd'));
    assert.equal(fs.readFileSync(path.join(directory, '.env'), 'utf8'), legacyPlaintext);
  });
});

test('encryption preserves ciphertext for unchanged values', () => {
  inTemporaryDirectory(directory => {
    const env = path.join(directory, '.env');
    const crypt = path.join(directory, 'fixture.crypt');
    fs.writeFileSync(env, 'FIRST=unchanged\nSECOND=before\n');
    assertSuccess(cli(directory, 'e'));
    const initial = fs.readFileSync(crypt, 'utf8');
    assertSuccess(cli(directory, 'encrypt'));
    assert.equal(fs.readFileSync(crypt, 'utf8'), initial);
    fs.writeFileSync(env, 'FIRST=unchanged\nSECOND=after\n');
    assertSuccess(cli(directory, 'e'));
    const updated = fs.readFileSync(crypt, 'utf8');
    assert.equal(updated.split('\n')[0], initial.split('\n')[0]);
    assert.notEqual(updated.split('\n')[1], initial.split('\n')[1]);
    assertSuccess(cli(directory, 'd'));
    assert.equal(fs.readFileSync(env, 'utf8'), 'FIRST=unchanged\nSECOND=after\n');
  });
});

for (const [label, ciphertext, passphrase] of [
  ['wrong password', legacyCiphertext, 'synthetic-wrong-password'],
  ['malformed base64', 'KNOWN=bad\n', password],
  ['malformed line', 'this is not an environment entry\n', password],
  ['truncated ciphertext', 'KNOWN=AAECAwQFBgcICQoLDA0ODw==\n', password],
]) {
  test(`CLI rejects ${label} without replacing existing plaintext`, () => {
    inTemporaryDirectory(directory => {
      fs.writeFileSync(path.join(directory, 'fixture.crypt'), ciphertext);
      fs.writeFileSync(path.join(directory, '.env'), 'SENTINEL=preserve\n');
      const result = cli(directory, 'd', passphrase);
      assert.equal(result.status, 1, result.stderr);
      assert.notEqual(result.stderr.trim(), '');
      assert.equal(fs.readFileSync(path.join(directory, '.env'), 'utf8'), 'SENTINEL=preserve\n');
    });
  });
}
