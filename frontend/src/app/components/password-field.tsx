"use client";

import { useState } from "react";
import { EyeIcon, LockIcon } from "./field-icons";

type PasswordFieldProps = {
  id: string;
  name: string;
  label: string;
  placeholder: string;
  autoComplete: string;
  error?: string;
};

export function PasswordField({ id, name, label, placeholder, autoComplete, error }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className="field-group">
      <label htmlFor={id}>{label}</label>
      <div className={`input-shell ${error ? "input-error" : ""}`}>
        <LockIcon />
        <input id={id} name={name} type={visible ? "text" : "password"} placeholder={placeholder} autoComplete={autoComplete} aria-invalid={Boolean(error)} aria-describedby={errorId} />
        <button className="password-toggle" type="button" onClick={() => setVisible((value) => !value)} aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"} aria-pressed={visible}>
          <EyeIcon hidden={visible} />
        </button>
      </div>
      {error && <p id={errorId} className="field-error">{error}</p>}
    </div>
  );
}
