import { deleteGarment, saveGarment } from "@/lib/garments";
import type { Garment } from "@/lib/types";
import { newRecordId, sameEntity, useLedger } from "../ledger-provider";
import { EditorDialog } from "../ui";

interface DialogProps {
  openingRaw: string | null;
  close: () => void;
  onSaved: (message: string) => void;
}

export function GarmentEditor({
  garment,
  openingRaw,
  close,
  onSaved,
}: DialogProps & { garment?: Garment }) {
  const { commit } = useLedger();
  const originalSizes = garment?.sizes.join("\n") ?? "";

  async function submit(form: FormData) {
    const id = garment?.id ?? newRecordId();
    const sizeText = String(form.get("sizes") ?? "").replace(/\r\n/g, "\n");
    const sizes =
      garment && sizeText === originalSizes
        ? garment.sizes
        : sizeText
            .split(/[\n,、，/／]/u)
            .map((size) => size.trim())
            .filter(Boolean);
    const result = await commit(
      openingRaw,
      (data) =>
        saveGarment(data, {
          id,
          name: String(form.get("name") ?? ""),
          sizes,
          notes: String(form.get("notes") ?? ""),
          active: !form.has("stopped"),
          required: form.has("required"),
        }),
      (latest) =>
        sameEntity(
          garment,
          latest.garments.find((item) => item.id === id),
        ),
    );
    if (!result.ok) return result.error;

    onSaved(garment ? "品目を更新しました。" : "品目を追加しました。");
    return null;
  }

  return (
    <EditorDialog
      title={garment ? "品目を編集" : "品目を追加"}
      submitLabel={garment ? "変更を保存" : "品目を追加"}
      close={close}
      submit={submit}
    >
      <div className="form-grid">
        <label className="field field-wide">
          品目名
          <input name="name" defaultValue={garment?.name} placeholder="例：夏用作業上着" required />
        </label>
        <label className="field field-wide">
          サイズ体系
          <textarea
            name="sizes"
            defaultValue={originalSizes}
            placeholder="例：S、M、L、LL"
            aria-describedby="garment-size-hint"
            required
          />
          <small id="garment-size-hint">改行、読点、カンマ、または / で区切ってください。</small>
        </label>
        <label className="field field-wide">
          備考
          <textarea name="notes" defaultValue={garment?.notes} />
        </label>
        <label className="field-checkbox field-wide">
          <input type="checkbox" name="required" defaultChecked={garment?.required} />
          在職者の必須品目にする
        </label>
        <label className="field-checkbox field-wide">
          <input
            type="checkbox"
            name="stopped"
            defaultChecked={garment ? !garment.active : false}
            aria-describedby="garment-stopped-hint"
          />
          利用を停止する
        </label>
        <p id="garment-stopped-hint" className="queue-detail field-wide">
          利用停止中は新規貸与を選べません。貸与済みの品目は返却できます。
        </p>
      </div>
    </EditorDialog>
  );
}

export function GarmentDeleteDialog({
  garment,
  openingRaw,
  close,
  onSaved,
}: DialogProps & { garment: Garment }) {
  const { commit } = useLedger();

  async function submit() {
    const result = await commit(
      openingRaw,
      (data) => deleteGarment(data, garment.id),
      (latest) =>
        sameEntity(
          garment,
          latest.garments.find((item) => item.id === garment.id),
        ),
    );
    if (!result.ok) return result.error;

    onSaved("品目を削除しました。");
    return null;
  }

  return (
    <EditorDialog title="品目を削除" submitLabel="削除する" close={close} submit={submit} danger>
      <p>「{garment.name}」を品目マスタから削除しますか？過去の貸与履歴は引き続き確認できます。</p>
    </EditorDialog>
  );
}
