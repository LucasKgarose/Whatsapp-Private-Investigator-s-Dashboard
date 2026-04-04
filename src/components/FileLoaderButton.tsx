import { useRef } from "react";

interface FileLoaderButtonProps {
  onFileSelected: (file: File) => void;
  label: string;
}

export function FileLoaderButton({ onFileSelected, label }: FileLoaderButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
      // Reset input so the same file can be re-selected
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div data-testid="file-loader-button">
      <input
        ref={inputRef}
        type="file"
        accept=".json"
        onChange={handleChange}
        data-testid="file-input"
        style={{ display: "none" }}
        aria-label={label}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        data-testid="file-loader-trigger"
      >
        {label}
      </button>
    </div>
  );
}
