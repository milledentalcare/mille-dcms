/* PostgreSQL lokal sebagai pengganti Supabase untuk uji (peran anon/authenticated/service_role + RPC gaya PostgREST).
 * Butuh PostgreSQL ≥ 15 (initdb, pg_ctl, psql). Bila tidak ada, uji Supabase dilewati. */
const { execFileSync, spawnSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const BIN = [process.env.PG_BIN, '/usr/lib/postgresql/17/bin', '/usr/lib/postgresql/16/bin', '/usr/lib/postgresql/15/bin'].filter(Boolean).find(d => fs.existsSync(path.join(d, 'initdb')));
function mulai() {
  if (!BIN) return null;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdcms-pg-')), root = process.getuid && process.getuid() === 0, port = String(54000 + (process.pid % 900));
  const env = Object.assign({}, process.env, { PGTZ: 'UTC' });
  if (root) execFileSync('chown', ['postgres', dir]);
  const sebagai = (cmd, args) => root ? execFileSync('runuser', ['-u', 'postgres', '--', cmd].concat(args), { env, stdio: 'pipe', cwd: '/' }) : execFileSync(cmd, args, { env, stdio: 'pipe', cwd: '/' });
  const user = root ? 'postgres' : os.userInfo().username;
  sebagai(path.join(BIN, 'initdb'), ['-D', dir + '/d', '-A', 'trust', '-E', 'UTF8', '--locale=C.UTF-8']);
  sebagai(path.join(BIN, 'pg_ctl'), ['-D', dir + '/d', '-o', `-p ${port} -k ${dir} -c listen_addresses=`, '-l', dir + '/log', '-w', 'start']);
  const psql = (sql, peran) => {
    const r = spawnSync(path.join(BIN, 'psql'), ['-h', dir, '-p', port, '-U', user, '-d', 'postgres', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose', '-f', '-'], { input: (peran ? `set role ${peran};\n` : '') + sql, encoding: 'utf8', maxBuffer: 1 << 28 });
    return { ok: r.status === 0, out: r.stdout.trim(), err: r.stderr };
  };
  psql('create role anon; create role authenticated; create role service_role bypassrls; grant usage on schema public to anon, authenticated, service_role; alter default privileges in schema public grant all on tables to anon, authenticated, service_role; alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;');
  const kutip = v => "'" + String(v).replace(/'/g, "''") + "'";
  const o = {
    psql, mati: false, panggil: [], KEY: 'sb_publishable_uji1234567890',
    /* meniru POST /rest/v1/rpc/<fn> dengan peran anon */
    fetch(url, opsi) {
      const fn = url.split('/rpc/')[1], a = JSON.parse(opsi.payload); o.panggil.push(fn);
      if (o.mati) return { code: 540, body: '{"message":"Project paused"}' };
      if (opsi.headers.apikey !== o.KEY) return { code: 401, body: '{"message":"Invalid API key"}' };
      const args = Object.keys(a).map(k => k + ' => ' + (Array.isArray(a[k]) ? 'array(select jsonb_array_elements_text(' + kutip(JSON.stringify(a[k])) + '::jsonb))' : typeof a[k] === 'object' ? kutip(JSON.stringify(a[k])) + '::jsonb' : kutip(a[k]))).join(', ');
      const r = psql(`select to_jsonb(public.${fn}(${args}));`, 'anon');
      if (r.ok) return { code: 200, body: r.out };
      const m = r.err.match(/ERROR:\s+(\w{5}): (.*)/) || [0, 'XX000', r.err];
      return { code: m[1] === '42883' ? 404 : m[1] === '42501' ? 403 : 400, body: JSON.stringify({ code: m[1], message: m[2] }) };
    },
    berhenti() { try { sebagai(path.join(BIN, 'pg_ctl'), ['-D', dir + '/d', '-m', 'immediate', 'stop']); } catch (e) { } fs.rmSync(dir, { recursive: true, force: true }); }
  };
  return o;
}
module.exports = { mulai };
