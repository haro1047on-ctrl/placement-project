"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import type { SessionUser } from "@/lib/types";
import { fetchJson } from "./format";

const NAV = [
  { href: "/", no: "01", label: "Overview" },
  { href: "/records", no: "02", label: "Records" },
  { href: "/quality", no: "03", label: "Quality Queue" },
  { href: "/rules", no: "04", label: "Rules Register" },
  { href: "/atlas", no: "05", label: "Dataset Atlas" },
  { href: "/journey", no: "06", label: "Journey & Evidence" },
  { href: "/portfolio", no: "07", label: "Portfolio" },
  { href: "/presentation", no: "08", label: "Presentation" },
  { href: "/audit", no: "09", label: "Confidentiality & Audit" },
];

export default function Masthead({
  session,
  modeLabel,
  demo,
}: {
  session: SessionUser;
  modeLabel: string;
  demo: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const isCurrent = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  async function logout() {
    setSigningOut(true);
    try {
      await fetchJson("/api/auth/logout", { method: "POST" });
    } catch {
      /* still leave the signed-in area */
    }
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="masthead">
      <div className="masthead-inner">
        <div>
          <p className="masthead-eyebrow">
            University of Sunderland · MSc Applied Data Science with Placement · PROM07
          </p>
          <p className="masthead-title">
            <Link href="/">
              The Checked Register <span className="reg-no">No. 2026</span>
            </Link>
          </p>
        </div>
        <div className="session-box">
          <span className="mode-badge" title={demo ? "Fictional sample data, held in memory" : "Connected to the database"}>
            {demo ? "Demo mode · sample data" : modeLabel}
          </span>
          <span className="who">
            Signed in as <strong>{session.username}</strong>
          </span>
          <span className="role-badge">
            {session.role === "administrator" ? "Administrator" : "Viewer"}
          </span>
          <button type="button" className="btn secondary small" onClick={logout} disabled={signingOut}>
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </div>
      <nav className="main-nav" aria-label="Main sections">
        <div className="main-nav-inner">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isCurrent(item.href) ? "page" : undefined}
            >
              <span className="nav-no" aria-hidden="true">{item.no}</span>
              {item.label}
            </Link>
          ))}
        </div>
      </nav>
    </header>
  );
}
