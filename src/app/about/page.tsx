import { PageHeading, RouteLink } from "@/components/ui";

export const metadata = { title: "このデモについて" };

export default function Page() {
  return (
    <>
      <PageHeading title="このデモについて" description="制服・作業着の貸与サイズ帳" />
      <div className="settings-grid">
        <section className="panel panel-body">
          <h2>この帳面でできること</h2>
          <p>
            総務・労務の担当者が、制服や作業着、安全靴を誰に何サイズで貸与したかを確認するためのデモです。
            返却期限の超過、サイズ交換待ち、退職者の未返却、必須品目の不足をホームで確認できます。
          </p>
          <h2>デモ用の架空データです</h2>
          <p>
            「（架空）中町オフィス」と着用者の仮名はデモ用です。個人情報の入力はお控えください。
          </p>
        </section>
        <section className="panel panel-body">
          <h2>データの保存先</h2>
          <p>
            データはこのブラウザの localStorage に保存されます。ブラウザや端末を変えるときは、 JSON
            バックアップを使って引き継げます。日付と時刻は日本時間で扱います。
          </p>
          <RouteLink href="/backup" className="button button-secondary">
            バックアップを開く
          </RouteLink>
          <h2>作者</h2>
          <p>きんじょー</p>
        </section>
      </div>
    </>
  );
}
