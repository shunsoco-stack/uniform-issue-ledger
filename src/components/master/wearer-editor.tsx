import type { Wearer } from "@/lib/types";
import { saveWearer } from "@/lib/wearers";
import { newRecordId, sameEntity, useLedger } from "../ledger-provider";
import { EditorDialog } from "../ui";

interface DialogProps {
  openingRaw: string | null;
  close: () => void;
  onSaved: (message: string) => void;
}

export function WearerEditor({
  wearer,
  openingRaw,
  close,
  onSaved,
}: DialogProps & { wearer?: Wearer }) {
  const { commit } = useLedger();

  async function submit(form: FormData) {
    const id = wearer?.id ?? newRecordId();
    const result = await commit(
      openingRaw,
      (data) =>
        saveWearer(data, {
          id,
          name: String(form.get("name") ?? ""),
          role: String(form.get("role") ?? ""),
          retired: wearer?.retired ?? false,
        }),
      (latest) =>
        sameEntity(
          wearer,
          latest.wearers.find((item) => item.id === id),
        ),
    );
    if (!result.ok) return result.error;

    onSaved(wearer ? "着用者を更新しました。" : "着用者を追加しました。");
    return null;
  }

  return (
    <EditorDialog
      title={wearer ? "着用者を編集" : "着用者を追加"}
      submitLabel={wearer ? "変更を保存" : "着用者を追加"}
      close={close}
      submit={submit}
    >
      <div className="form-grid">
        <label className="field field-wide">
          着用者の仮名
          <input name="name" defaultValue={wearer?.name} placeholder="例：東" required />
        </label>
        <label className="field field-wide">
          所属・役割
          <input name="role" defaultValue={wearer?.role} placeholder="例：出荷担当" required />
        </label>
      </div>
    </EditorDialog>
  );
}

export function WearerRetirementDialog({
  wearer,
  openingRaw,
  close,
  onSaved,
}: DialogProps & { wearer: Wearer }) {
  const { commit } = useLedger();
  const label = wearer.retired ? "在職に戻す" : "退職扱いにする";

  async function submit() {
    const result = await commit(
      openingRaw,
      (data) => saveWearer(data, { ...wearer, retired: !wearer.retired }),
      (latest) =>
        sameEntity(
          wearer,
          latest.wearers.find((item) => item.id === wearer.id),
        ),
    );
    if (!result.ok) return result.error;

    onSaved(wearer.retired ? "在職に戻しました。" : "退職扱いにしました。");
    return null;
  }

  return (
    <EditorDialog
      title={label}
      submitLabel={label}
      close={close}
      submit={submit}
      danger={!wearer.retired}
    >
      <p>
        「{wearer.name}」さんを{label}ことを確認してください。
      </p>
      {wearer.retired ? (
        <p>新規貸与と必須品目の確認の対象に戻ります。</p>
      ) : (
        <p>未返却の貸与がある場合は「今見るべきこと」に表示されます。</p>
      )}
    </EditorDialog>
  );
}
