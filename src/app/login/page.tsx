"use client";

import { useActionState } from "react";
import { login } from "@/app/actions";

export default function LoginPage() {
  const [error, action, pending] = useActionState(login, null);
  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <form action={action} className="card w-full max-w-sm space-y-4 p-6">
        <div>
          <div className="text-3xl">🏠</div>
          <h1 className="mt-2 text-xl font-semibold">Домашние дела</h1>
          <p className="text-sm text-muted">Введите пароль, чтобы продолжить</p>
        </div>
        <input
          name="password"
          type="password"
          autoFocus
          required
          autoComplete="current-password"
          placeholder="Пароль"
          className="input"
        />
        {error && <p className="text-sm text-danger">{error}</p>}
        <button className="btn-primary w-full" disabled={pending}>
          {pending ? "Входим…" : "Войти"}
        </button>
      </form>
    </main>
  );
}
