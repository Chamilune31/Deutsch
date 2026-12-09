/** Code Python qui exécute l'exercice : code de l'utilisatrice, puis tests, sortie standard capturée. */
export const HARNESS = `
import sys, io

def __run_exercise(user, tests, verify):
    out = io.StringIO()
    old = sys.stdout
    sys.stdout = out
    g = {"__name__": "__main__"}
    status, msg = "ok", ""
    try:
        try:
            exec(compile(user, "ta_solution.py", "exec"), g)
        except SyntaxError as e:
            status, msg = "error", f"Erreur de syntaxe ligne {e.lineno} : {e.msg}"
        except Exception as e:
            line = ""
            tb = e.__traceback__
            while tb is not None:
                if tb.tb_frame.f_code.co_filename == "ta_solution.py":
                    line = f" (ligne {tb.tb_lineno})"
                tb = tb.tb_next
            status, msg = "error", f"{type(e).__name__}{line} : {e}"
        if status == "ok" and verify:
            try:
                exec(compile(tests, "tests.py", "exec"), g)
            except AssertionError as e:
                status, msg = "ko", str(e) or "Un test a échoué."
            except Exception as e:
                status, msg = "error", f"{type(e).__name__} pendant les tests : {e}"
    finally:
        sys.stdout = old
    return [status, msg, out.getvalue()[:5000]]
`;

export type PyResult = { status: 'ok' | 'ko' | 'error' | 'timeout'; msg: string; stdout: string };
