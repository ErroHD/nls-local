import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { LOCAL, LOCAL_EMAIL, MOCK, MOCK_EMAIL, supabase } from "./store"

type AuthState =
  | { status: "loading" }
  | { status: "out" }
  | { status: "in"; email: string }

type AuthApi = AuthState & {
  signIn(email: string, password: string): Promise<void>
  signUp(email: string, password: string): Promise<"confirm" | "done">
  resetPassword(email: string): Promise<void>
  signOut(): Promise<void>
}

const Ctx = createContext<AuthApi | null>(null)

/** Supabase answers in English; the team reads German. */
function german(message: string): string {
  const m = message.toLowerCase()
  if (m.includes("nicht freigeschaltet") || m.includes("database error saving new user"))
    return "Diese E-Mail ist nicht freigeschaltet. Frag deinen Admin, dich im Team einzutragen."
  if (m.includes("invalid login")) return "Name oder Passwort stimmt nicht."
  if (m.includes("email not confirmed")) return "Bitte bestätige erst deine E-Mail (Link im Postfach)."
  if (m.includes("already registered")) return "Für diese E-Mail gibt es schon ein Konto. Melde dich an."
  if (m.includes("password should be")) return "Das Passwort braucht mindestens 8 Zeichen."
  if (m.includes("rate limit")) return "Zu viele Versuche. Warte ein paar Minuten."
  return message
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(LOCAL ? { status: "in", email: LOCAL_EMAIL } : MOCK ? { status: "in", email: MOCK_EMAIL } : { status: "loading" })

  useEffect(() => {
    if (LOCAL || MOCK || !supabase) {
      if (!MOCK && !LOCAL) setState({ status: "out" })
      return
    }
    supabase.auth.getSession().then(({ data }) => {
      const email = data.session?.user.email
      setState(email ? { status: "in", email: email.toLowerCase() } : { status: "out" })
    })
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const email = session?.user.email
      setState(email ? { status: "in", email: email.toLowerCase() } : { status: "out" })
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const api: AuthApi = {
    ...state,
    async signIn(email, password) {
      if (MOCK) return setState({ status: "in", email: MOCK_EMAIL })
      if (!supabase) return
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) throw new Error(german(error.message))
    },
    async signUp(email, password) {
      if (!supabase) return "done"
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: window.location.origin },
      })
      if (error) throw new Error(german(error.message))
      return data.session ? "done" : "confirm"
    },
    async resetPassword(email) {
      if (!supabase) return
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin })
      if (error) throw new Error(german(error.message))
    },
    async signOut() {
      if (LOCAL) return
      if (MOCK) return setState({ status: "out" })
      await supabase?.auth.signOut()
    },
  }

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useAuth(): AuthApi {
  const v = useContext(Ctx)
  if (!v) throw new Error("useAuth outside AuthProvider")
  return v
}
