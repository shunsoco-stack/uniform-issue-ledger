import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { LedgerProvider } from "@/components/ledger-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "制服・作業着の貸与サイズ帳",
    template: "%s | 制服・作業着の貸与サイズ帳",
  },
  description: "誰に何を貸与しているか、返却やサイズ交換の状況を確認できる着用品の貸与サイズ帳。",
};

export const viewport: Viewport = { themeColor: "#f5f4ef" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <LedgerProvider>
          <AppShell>{children}</AppShell>
        </LedgerProvider>
      </body>
    </html>
  );
}
