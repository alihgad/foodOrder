"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { UtensilsCrossed, Users, Vote, ClipboardList } from "lucide-react";
import Link from "next/link";

export default function Home() {
  const { user, loading } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  const features = [
    { icon: Vote, title: t.home.features.vote.title, desc: t.home.features.vote.desc },
    { icon: ClipboardList, title: t.home.features.order.title, desc: t.home.features.order.desc },
    { icon: Users, title: t.home.features.track.title, desc: t.home.features.track.desc },
  ];

  return (
    <div className="relative overflow-hidden">
      <div className="gradient-brand-light">
        <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 sm:py-32">
          <div className="text-center">
            <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl gradient-brand shadow-xl shadow-brand-500/30">
              <UtensilsCrossed className="h-8 w-8 text-white" />
            </div>
            <h1 className="text-5xl font-extrabold tracking-tight text-stone-900 sm:text-6xl">
              {t.home.title1}
              <span className="text-brand-600"> {t.home.title2}</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-stone-600">{t.home.subtitle}</p>
            <div className="mt-10 flex items-center justify-center gap-4">
              <Link href="/register" className="btn-primary px-8 py-4 text-base">
                {t.home.getStarted}
              </Link>
              <Link href="/login" className="btn-secondary px-8 py-4 text-base">
                {t.home.signIn}
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-3">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="rounded-2xl border border-stone-200 bg-white p-8 card-hover"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50">
                <feature.icon className="h-6 w-6 text-brand-600" />
              </div>
              <h3 className="text-lg font-semibold text-stone-900">{feature.title}</h3>
              <p className="mt-2 text-sm text-stone-500">{feature.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
