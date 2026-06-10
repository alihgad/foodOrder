"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle, XCircle, ArrowRight } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { api } from "@/lib/api";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");
  const { t } = useLanguage();

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage(t.auth.verifyEmail.invalidLink);
      return;
    }

    api.verifyEmail(token)
      .then((res) => {
        setStatus("success");
        setMessage(res.message);
      })
      .catch((err) => {
        setStatus("error");
        setMessage(err.message || t.auth.verifyEmail.failTitle);
      });
  }, [token, t.auth.verifyEmail.invalidLink, t.auth.verifyEmail.failTitle]);

  if (status === "loading") {
    return (
      <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-4">
        <div className="animate-fade-in text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
          <p className="mt-4 text-sm text-stone-500">{t.auth.verifyEmail.verifying}</p>
        </div>
      </div>
    );
  }

  const isSuccess = status === "success";

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-4">
      <div className="w-full max-w-md animate-fade-in text-center">
        <div
          className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl ${
            isSuccess ? "bg-emerald-100" : "bg-red-100"
          }`}
        >
          {isSuccess ? (
            <CheckCircle className="h-7 w-7 text-emerald-600" />
          ) : (
            <XCircle className="h-7 w-7 text-red-600" />
          )}
        </div>
        <h1 className="text-2xl font-bold text-stone-900">
          {isSuccess ? t.auth.verifyEmail.successTitle : t.auth.verifyEmail.failTitle}
        </h1>
        <p className="mt-2 text-sm text-stone-500">{message}</p>
        <Link href={isSuccess ? "/login" : "/register"} className="btn-primary mt-6 inline-flex">
          {isSuccess ? t.auth.verifyEmail.goToLogin : t.auth.verifyEmail.tryAgain}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-96 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
