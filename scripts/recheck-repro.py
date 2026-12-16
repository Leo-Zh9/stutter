#!/usr/bin/env python3
"""Re-runs a finding's repro.sh, faulted then clean, each on a fresh database against the
target's current build in .targets: migrate, seed, start the app, send, query.
usage: scripts/recheck-repro.py <target> <finding-dir> "<SQL that prints the rows to compare>"
       scripts/recheck-repro.py <target> <dir with repro.sh> "<SQL>" --state <file.sql>
With --state, the repro dir is taken relative to targets/<target>, and it runs twice: once as a
control and once with the SQL file applied after the fixtures (the state a crash leaves).
"""
import json, os, random, subprocess, sys, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PGBIN = open(f"{ROOT}/.pgbin").read().strip()
PORT = open(f"{ROOT}/.pgport").read().strip()
SOCK = f"{ROOT}/.pgsock"


def psql(db, sql):
    return subprocess.run([f"{PGBIN}/psql", "-h", SOCK, "-p", PORT, "-U", "postgres", "-X", "-q", "-A", "-t", "-d", db, "-c", sql],
                          capture_output=True, text=True, check=True).stdout.strip()


def prog(args, cfgdir):
    if args and args[0].startswith("."):
        args = [os.path.normpath(os.path.join(cfgdir, args[0]))] + args[1:]
    return args


def fill(s, m):
    for k, v in m.items():
        s = s.replace("{" + k + "}", v)
    return s


def run(target, finding, mode, query, state=None):
    cfgpath = f"{ROOT}/targets/{target}/stutter.json"
    cfg = json.load(open(cfgpath))
    cfgdir = os.path.dirname(cfgpath)
    db = f"curlcheck_{target.replace('-', '_')}_{mode}"
    psql("postgres", f"DROP DATABASE IF EXISTS {db}")
    psql("postgres", f"CREATE DATABASE {db}")
    appport = str(random.randint(35000, 35999))
    m = {"DATABASE_URL": f"postgres://postgres@127.0.0.1:{PORT}/{db}?sslmode=disable", "PORT": appport,
         "ADDR": f"127.0.0.1:{appport}", "HOST": "127.0.0.1"}
    workdir = os.path.normpath(os.path.join(cfgdir, cfg.get("dir", ".")))
    prep = cfg["prepare"]
    env = dict(os.environ, **dict(fill(e, m).split("=", 1) for e in prep.get("migrate_env", [])))
    subprocess.run(prog([fill(a, m) for a in prep["migrate_cmd"]], cfgdir), cwd=workdir, env=env, check=True, capture_output=True)
    subprocess.run([f"{PGBIN}/psql", "-h", SOCK, "-p", PORT, "-U", "postgres", "-X", "-q", "-d", db, "-f",
                    os.path.join(cfgdir, prep["seed_file"])], check=True, capture_output=True)
    if state is not None and mode == "state":
        subprocess.run([f"{PGBIN}/psql", "-h", SOCK, "-p", PORT, "-U", "postgres", "-X", "-q", "-d", db, "-f", os.path.join(cfgdir, state)], check=True, capture_output=True)
    env = dict(os.environ, **dict(fill(e, m).split("=", 1) for e in cfg["env"]))
    log = open(f"/tmp/recheck-{target}-{mode}.log", "w")
    app = subprocess.Popen(prog([fill(a, m) for a in cfg["start"]], cfgdir), cwd=workdir, env=env, stdout=log, stderr=log, start_new_session=True)
    try:
        for _ in range(120):
            try:
                urllib.request.urlopen(f"http://127.0.0.1:{appport}{cfg.get('health', '/')}", timeout=2)
                break
            except urllib.error.HTTPError:
                break
            except Exception:
                time.sleep(0.5)
        script = f"{ROOT}/targets/{target}/{finding}/repro.sh" if state is not None else f"{ROOT}/targets/{target}/hunt/{finding}/repro.sh"
        out = subprocess.run([script] + ([] if state is not None else [mode]), env=dict(os.environ, BASE_URL=f"http://127.0.0.1:{appport}"),
                             capture_output=True, text=True)
        time.sleep(1)
        return out.stdout.strip().replace("\n", "; "), psql(db, query).replace("\n", " / ")
    finally:
        os.killpg(app.pid, 15)
        app.wait()
        psql("postgres", f"DROP DATABASE IF EXISTS {db}")


if __name__ == "__main__":
    target, finding, query = sys.argv[1], sys.argv[2], sys.argv[3]
    state = sys.argv[5] if len(sys.argv) > 5 and sys.argv[4] == "--state" else None
    for mode in (("control", "state") if state else ("faulted", "clean")):
        sent, rows = run(target, finding, mode, query, state)
        print(f"{target} {finding} {mode}: {sent} => {rows}")
