import { useState, type FormEvent } from "react"
import { m, useReducedMotion } from "motion/react"
import { useAuth } from "@/lib/auth"
import { MOCK } from "@/lib/store"
import { loginEmail } from "../../shared/teamLogin.js"

type Mode = "in" | "activate" | "reset"
const EASE = [0.22, 1, 0.36, 1] as const

/** Logged-out page (owner 2026-11-23: "login zack zack zack"): the mark, the fields, one button.
 *  Code redemption and password reset stay one tap away as text links. */
export function Login() {
  const reduce = useReducedMotion()
  return (
    <main className="grid min-h-[100dvh] place-items-center px-4 py-10">
      <m.div initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduce ? 0.35 : 1, ease: EASE }} className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <span aria-hidden className="brand-mark size-12! rounded-2xl! text-xl!">N</span>
          <h1 className="text-2xl text-ink-000">NLS Studio</h1>
        </div>
        <AuthCard />
      </m.div>
    </main>
  )
}

function AuthCard() {
  const auth = useAuth()
  const [mode, setMode] = useState<Mode>("in")
  const [login, setLogin] = useState("")
  const [password, setPassword] = useState("")
  const [code, setCode] = useState("")
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null)
  const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())

  async function submit(e: FormEvent) {
    e.preventDefault()
    // Say what is missing instead of greying out the button.
    const problem =
      mode === "in" && !loginEmail(login)
        ? "Name oder E-Mail fehlt."
        : mode !== "in" && !isEmail(login)
          ? "E-Mail ungültig."
          : mode === "activate" && code.trim().length < 4
            ? "Code aus der Kaufbestätigung fehlt."
            : mode !== "reset" && password.length < 8
              ? "Passwort: mindestens 8 Zeichen."
              : ""
    if (problem) return setMsg({ text: problem, error: true })
    setBusy(true)
    setMsg(null)
    try {
      if (mode === "in") await auth.signIn(loginEmail(login), password)
      else if (mode === "activate") {
        if (!MOCK) {
          const r = await fetch("/api/redeem", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: login, code, password }) })
          const body = (await r.json().catch(() => ({}))) as { error?: string }
          if (!r.ok) throw new Error(body.error || "Aktivierung fehlgeschlagen")
        }
        await auth.signIn(login, password)
      } else {
        await auth.resetPassword(login)
        setMsg({ text: "Link ist unterwegs, falls es das Konto gibt.", error: false })
      }
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : String(err), error: true })
    } finally {
      setBusy(false)
    }
  }

  const go = (m: Mode) => {
    setMode(m)
    setMsg(null)
  }
  const cta = { in: "Anmelden", activate: "Zugang aktivieren", reset: "Link schicken" }[mode]

  return (
    <form onSubmit={submit} noValidate className="panel p-5 sm:p-6" aria-label={cta}>
      <div className="flex flex-col gap-3">
        <label className="sr-only" htmlFor="login-id">{mode === "in" ? "Name oder E-Mail" : "E-Mail vom Kauf"}</label>
        <input
          id="login-id"
          className="field"
          placeholder={mode === "in" ? "Name oder E-Mail" : "E-Mail vom Kauf"}
          type={mode === "in" ? "text" : "email"}
          name={mode === "in" ? "username" : "email"}
          autoComplete={mode === "in" ? "username" : "email"}
          autoCapitalize="none"
          spellCheck={false}
          required
          value={login}
          onChange={(e) => setLogin(e.target.value)}
        />
        {mode === "activate" && (
          <>
            <label className="sr-only" htmlFor="login-code">Zugangscode aus der Kaufbestätigung</label>
            <input id="login-code" className="field" placeholder="Zugangscode" name="code" autoComplete="one-time-code" autoCapitalize="none" spellCheck={false} required value={code} onChange={(e) => setCode(e.target.value)} />
          </>
        )}
        {mode !== "reset" && (
          <>
            <label className="sr-only" htmlFor="login-pw">{mode === "in" ? "Passwort" : "Neues Passwort, mindestens 8 Zeichen"}</label>
            <input
              id="login-pw"
              className="field"
              placeholder={mode === "in" ? "Passwort" : "Neues Passwort (8+ Zeichen)"}
              type="password"
              name="password"
              autoComplete={mode === "in" ? "current-password" : "new-password"}
              minLength={8}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </>
        )}
        {msg && (
          <p role={msg.error ? "alert" : "status"} className={`text-sm ${msg.error ? "text-alert-text" : "text-ok-text"}`}>
            {msg.text}
          </p>
        )}
        <button type="submit" className="btn press mt-1 min-h-12 w-full text-base" disabled={busy}>
          {busy ? "Moment…" : cta}
        </button>
      </div>

      <div className="mt-2 flex flex-wrap justify-center gap-x-5 text-sm">
        {mode === "in" ? (
          <>
            <button type="button" className="textlink" onClick={() => go("activate")}>Code einlösen</button>
            <button type="button" className="textlink" onClick={() => go("reset")}>Passwort vergessen</button>
          </>
        ) : (
          <button type="button" className="textlink" onClick={() => go("in")}>Zurück zum Login</button>
        )}
      </div>
    </form>
  )
}
