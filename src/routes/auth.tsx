import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import logoPrimary from "@/assets/logo-holidays-home.jpeg.asset.json";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({ meta: [{ title: "Accedi — DEA Central Room Holidays Home" }] }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [accessCode, setAccessCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [expectedCode, setExpectedCode] = useState<string>("310211");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard", replace: true });
    });
    // Carica codice corrente da app_settings (se presente)
    supabase.from("app_settings").select("value").eq("key", "access_code").maybeSingle().then(({ data }) => {
      if (data?.value) setExpectedCode(String(data.value).replace(/^"|"$/g, ""));
    });
  }, [navigate]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (accessCode.trim() !== expectedCode.trim()) {
      toast.error("Codice non valido");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInAnonymously();
      if (error) throw error;
      navigate({ to: "/dashboard", replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Errore");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background via-secondary to-background p-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-[var(--shadow-elegant)]">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <img src={logoPrimary.url} alt="DEA Central Room" className="h-28 w-28 rounded-full object-contain" />
          <h1 className="text-xl font-semibold tracking-tight">Accesso riservato</h1>
          <p className="text-sm text-muted-foreground">Inserisci il codice univoco</p>
        </div>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="code">Codice</Label>
            <Input
              id="code"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value)}
              required
              autoFocus
              className="text-center text-lg tracking-[0.4em]"
            />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Entra"}
          </Button>
        </form>
        <p className="mt-6 text-center text-xs text-muted-foreground">DEA Central Room — Holidays Home</p>
      </div>
    </div>
  );
}