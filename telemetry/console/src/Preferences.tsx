import { useState } from "react";
import { FilterSelect } from "./FilterSelect";
import { roleName, type Session } from "./api";
import { appearance, saveAppearance, type Appearance } from "./theme";

const THEMES: { value: Appearance; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export function Preferences({ session }: { session: Session }) {
  const [theme, setTheme] = useState(appearance);
  const changeTheme = (next: string) => {
    setTheme(next as Appearance);
    saveAppearance(next as Appearance);
  };
  return (
    <div className="flex max-w-2xl flex-col gap-3">
      <section className="rounded-xl border bg-card">
        <h2 className="border-b px-3.5 py-2.5 text-sm font-medium">Appearance</h2>
        <div className="flex flex-wrap items-center justify-between gap-4 px-3.5 py-2.5">
          <span className="text-sm">
            Theme <span className="text-xs text-subtle-foreground">· saved in this browser</span>
          </span>
          <FilterSelect
            label="Theme"
            value={theme}
            options={THEMES}
            onChange={changeTheme}
            className="w-36"
          />
        </div>
      </section>
      <section className="rounded-xl border bg-card">
        <h2 className="border-b px-3.5 py-2.5 text-sm font-medium">Your account</h2>
        <dl className="divide-y px-3.5 text-sm">
          <div className="flex flex-wrap justify-between gap-3 py-2.5">
            <dt className="text-muted-foreground">Email</dt>
            <dd className="break-all">{session.email}</dd>
          </div>
          <div className="flex justify-between gap-3 py-2.5">
            <dt className="text-muted-foreground">Role</dt>
            <dd>{roleName(session.role)}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
