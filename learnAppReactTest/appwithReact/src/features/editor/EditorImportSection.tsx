import { useId, useMemo, useState } from "react";
import type { ChangeEvent } from "react";
import { useAppDispatch } from "../../app/state/AppProvider";
import { parseImportText, type ImportOptions, type PairSeparatorPreset } from "../../domain/study/importer";
import { extractImportTextFromFile } from "../../infrastructure/files/importTextExtractor";

const SEPARATOR_OPTIONS: Array<{
  value: PairSeparatorPreset;
  label: string;
  sample: string;
}> = [
  {
    value: "dash",
    label: "Tiret",
    sample: "Terme - Definition"
  },
  {
    value: "comma",
    label: "Virgule",
    sample: "Terme, Definition"
  },
  {
    value: "colon",
    label: "Deux-points",
    sample: "Terme : Definition"
  },
  {
    value: "custom",
    label: "Personnalise",
    sample: "Terme <sep> Definition"
  }
];

interface EditorImportSectionProps {
  setId: string;
  compact?: boolean;
}

export function EditorImportSection({ setId, compact = false }: EditorImportSectionProps) {
  const dispatch = useAppDispatch();
  const [importText, setImportText] = useState("");
  const [separatorPreset, setSeparatorPreset] = useState<PairSeparatorPreset>("dash");
  const [customSeparator, setCustomSeparator] = useState("");
  const [selectedFileName, setSelectedFileName] = useState("");
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [importError, setImportError] = useState("");
  const fileInputId = useId();

  const importOptions: ImportOptions = useMemo(
    () => ({
      pairSeparatorPreset: separatorPreset,
      customPairSeparator: customSeparator,
      cardSeparator: "\n"
    }),
    [customSeparator, separatorPreset]
  );

  const previewCards = useMemo(() => parseImportText(importText, importOptions), [importOptions, importText]);
  const activeSeparator = SEPARATOR_OPTIONS.find((option) => option.value === separatorPreset);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    const input = event.currentTarget;

    if (!file) {
      return;
    }

    try {
      setImportError("");
      setIsReadingFile(true);
      const extractedText = await extractImportTextFromFile(file);
      setImportText(extractedText);
      setSelectedFileName(file.name);
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "Impossible de lire ce fichier.");
    } finally {
      setIsReadingFile(false);
      input.value = "";
    }
  }

  function resetImportArea() {
    setImportText("");
    setSelectedFileName("");
    setImportError("");
  }

  function handleImport() {
    if (separatorPreset === "custom" && !customSeparator) {
      setImportError("Ajoute un separateur personnalise avant d'importer.");
      return;
    }

    if (!importText.trim()) {
      setImportError("Ajoute du texte ou charge un fichier avant d'importer.");
      return;
    }

    if (previewCards.length === 0) {
      setImportError("Aucune carte detectee. Verifie le separateur choisi et le format du contenu.");
      return;
    }

    dispatch({
      type: "import_cards",
      setId,
      rawText: importText,
      options: importOptions
    });
    resetImportArea();
  }

  if (compact) {
    return (
      <section className="editor-import-panel editor-import-panel--compact">
        <div className="editor-import-panel__copy">
          <span className="eyebrow">Importer</span>
          <h3>Importer des cartes</h3>
          <p className="muted">Colle ton texte ou ajoute un fichier, puis importe directement.</p>
        </div>

        <div className="editor-import-panel__file editor-import-panel__file--compact">
          <label className="button button--secondary import-file-button" htmlFor={fileInputId}>
            {isReadingFile ? "Lecture..." : "Choisir un fichier"}
          </label>
          <span className="muted">{selectedFileName || "TXT ou PDF"}</span>
          <input
            accept=".txt,.pdf,text/plain,application/pdf"
            className="import-file-input"
            id={fileInputId}
            onChange={handleFileChange}
            type="file"
          />
        </div>

        <div className="import-panel import-panel--compact">
          <span className="eyebrow">Séparateur</span>
          <div className="separator-choice-grid">
            {SEPARATOR_OPTIONS.map((option) => (
              <button
                className={`separator-chip ${separatorPreset === option.value ? "is-active" : ""}`}
                key={option.value}
                onClick={() => setSeparatorPreset(option.value)}
                type="button"
              >
                {option.label}
              </button>
            ))}
          </div>
          {separatorPreset === "custom" ? (
            <label className="field">
              <span>Séparateur personnalisé</span>
              <input
                dir="auto"
                placeholder="Exemple: => ou ||"
                value={customSeparator}
                onChange={(event) => setCustomSeparator(event.target.value)}
              />
            </label>
          ) : null}
          <small>Exemple: {separatorPreset === "custom" ? "Terme => Définition" : activeSeparator?.sample}</small>
        </div>

        <label className="field field--editor-import">
          <span>Contenu</span>
          <textarea
            dir="auto"
            placeholder="Exemple&#10;Mitochondrie - Production d'ATP&#10;Ribosome - Synthese des proteines"
            rows={8}
            value={importText}
            onChange={(event) => setImportText(event.target.value)}
          />
        </label>

        <div className="editor-import-panel__footer editor-import-panel__footer--compact">
          <div className="import-summary">
            <strong>{previewCards.length} carte(s) détectée(s)</strong>
            <small>Une ligne = une carte.</small>
          </div>
          <div className="inline-actions">
            <button className="button button--ghost" onClick={resetImportArea} type="button">
              Vider
            </button>
            <button className="button" disabled={isReadingFile} onClick={handleImport} type="button">
              Importer
            </button>
          </div>
        </div>

        {importError ? <p className="error-text">{importError}</p> : null}
      </section>
    );
  }

  return (
    <section className="editor-import-panel">
      <div className="editor-import-panel__header">
        <div className="editor-import-panel__copy">
          <span className="eyebrow">Importer</span>
          <h3>Texte, PDF ou TXT vers cartes</h3>
          <p className="muted">Ajoute ton contenu brut, choisis le bon separateur, puis verifie les cartes detectees avant l'import.</p>
        </div>

        <div className="editor-import-panel__file">
          <label className="button button--secondary import-file-button" htmlFor={fileInputId}>
            {isReadingFile ? "Lecture..." : "Choisir un fichier"}
          </label>
          {selectedFileName ? <span className="import-file-name">{selectedFileName}</span> : <span className="muted">TXT ou PDF</span>}
          <input
            accept=".txt,.pdf,text/plain,application/pdf"
            className="import-file-input"
            id={fileInputId}
            onChange={handleFileChange}
            type="file"
          />
        </div>
      </div>

      <div className="editor-import-panel__controls">
        <div className="import-panel">
          <span className="eyebrow">Separateur</span>
          <h4>Format terme / definition</h4>
          <div className="separator-choice-grid">
            {SEPARATOR_OPTIONS.map((option) => (
              <button
                className={`separator-chip ${separatorPreset === option.value ? "is-active" : ""}`}
                key={option.value}
                onClick={() => setSeparatorPreset(option.value)}
                type="button"
              >
                {option.label}
              </button>
            ))}
          </div>
          {separatorPreset === "custom" ? (
            <label className="field">
              <span>Separateur personnalise</span>
              <input
                dir="auto"
                placeholder="Exemple: => ou ||"
                value={customSeparator}
                onChange={(event) => setCustomSeparator(event.target.value)}
              />
            </label>
          ) : null}
          <p className="muted">Exemple attendu: {separatorPreset === "custom" ? "Terme => Definition" : activeSeparator?.sample}</p>
        </div>

        <div className="import-panel import-panel--hint">
          <span className="eyebrow">Conseil</span>
          <h4>Import rapide</h4>
          <p className="muted">Une carte par ligne. L'import accepte aussi des variantes utiles en arabe comme `،`, `:` ou `-` selon le format choisi.</p>
          <div className="import-summary">
            <strong>{previewCards.length} carte(s) detectee(s)</strong>
            <small>Tu peux relire et corriger le texte avant de lancer l'import.</small>
          </div>
        </div>
      </div>

      <label className="field field--editor-import">
        <span>Contenu a convertir</span>
        <textarea
          dir="auto"
          placeholder="Exemple&#10;Mitochondrie - Production d'ATP&#10;Ribosome - Synthese des proteines"
          rows={10}
          value={importText}
          onChange={(event) => setImportText(event.target.value)}
        />
      </label>

      <div className="editor-import-panel__footer">
        <div className="inline-actions">
          <button className="button button--ghost" onClick={resetImportArea} type="button">
            Vider
          </button>
          <button className="button" disabled={isReadingFile} onClick={handleImport} type="button">
            Importer les cartes
          </button>
        </div>
      </div>

      {importError ? <p className="error-text">{importError}</p> : null}
    </section>
  );
}
