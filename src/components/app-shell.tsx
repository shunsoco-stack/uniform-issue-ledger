"use client";

import type { ReactNode } from "react";
import { Icon, type IconName } from "./icon";
import { useLedger } from "./ledger-provider";
import { Notice, RouteLink, useRouteLocation } from "./ui";

const navigation: { href: string; title: string; short: string; icon: IconName }[] = [
  { href: "/", title: "ホーム", short: "ホーム", icon: "home" },
  { href: "/issues", title: "貸与と履歴", short: "貸与", icon: "list" },
  { href: "/issues/new", title: "新規貸与", short: "新規", icon: "plus" },
  { href: "/garments", title: "品目と着用者", short: "品目・着用者", icon: "shirt" },
  { href: "/backup", title: "バックアップ", short: "保管", icon: "archive" },
];

function Navigation({ pathname, mobile = false }: { pathname: string; mobile?: boolean }) {
  return (
    <nav
      className={mobile ? "mobile-nav" : "nav-links"}
      aria-label={mobile ? "下部メニュー" : "メインメニュー"}
    >
      {navigation.map(({ href, title, short, icon }) => {
        const active =
          pathname === href ||
          (href === "/issues" && pathname.startsWith("/issues/") && pathname !== "/issues/new") ||
          (href === "/garments" && pathname.startsWith("/garments/"));
        return (
          <RouteLink
            key={href}
            href={href}
            className={mobile ? "mobile-nav-link" : "nav-link"}
            aria-current={active ? "page" : undefined}
          >
            <Icon name={icon} className="nav-icon" />
            <span className="nav-text">{mobile ? short : title}</span>
          </RouteLink>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { snapshot, clock } = useLedger();
  const { pathname } = useRouteLocation();

  return (
    <div className="app-shell">
      <a href="#main-content" className="visually-hidden skip-link">
        本文へ移動
      </a>
      <aside className="sidebar">
        <RouteLink href="/" className="brand">
          <span className="brand-mark">
            <Icon name="shirt" />
          </span>
          <span className="brand-copy">
            <span className="brand-label">制服・作業着</span>
            <span className="brand-title">貸与サイズ帳</span>
          </span>
        </RouteLink>
        <Navigation pathname={pathname} />
        <div className="sidebar-footer">
          <RouteLink
            href="/about"
            className="nav-link"
            aria-current={pathname === "/about" ? "page" : undefined}
          >
            <Icon name="info" className="nav-icon" />
            このデモについて
          </RouteLink>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <span className="topbar-tag">
            <Icon name="shirt" />
            {snapshot?.data?.siteName ?? "制服・作業着の貸与サイズ帳"}
          </span>
          <div className="topbar-meta">
            {clock && (
              <span className="topbar-date">
                <Icon name="calendar" />
                <time dateTime={`${clock.date}T${clock.time}+09:00`}>
                  {clock.date} {clock.time}
                </time>
                <span className="topbar-zone">JST</span>
              </span>
            )}
            <RouteLink href="/about" className="demo-label">
              デモ用の架空データです
            </RouteLink>
          </div>
        </header>
        <main id="main-content" className="main-content" tabIndex={-1}>
          {snapshot?.error && (
            <div className="state-panel">
              <Notice message={snapshot.error} />
              {pathname !== "/backup" && (
                <RouteLink href="/backup" className="button button-secondary">
                  バックアップを開く
                </RouteLink>
              )}
            </div>
          )}
          {children}
        </main>
      </div>
      <Navigation pathname={pathname} mobile />
    </div>
  );
}
