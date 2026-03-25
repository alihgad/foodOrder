"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { UtensilsCrossed, Users, Vote, ClipboardList } from "lucide-react";
import Link from "next/link";

export default function Home() {
  const { user, loading } = useAuth();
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

  return (
    <div className="relative overflow-hidden">
      {/* Hero */}
      <div className="gradient-brand-light">
        <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 sm:py-32">
          <div className="text-center">
            <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl gradient-brand shadow-xl shadow-brand-500/30">
              <UtensilsCrossed className="h-8 w-8 text-white" />
            </div>
            <h1 className="text-5xl font-extrabold tracking-tight text-stone-900 sm:text-6xl">
              Team Food
              <span className="text-brand-600"> Ordering</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-stone-600">
              Simplify group food orders. Create polls, pick a restaurant,
              let everyone choose their meal, and track it all in one place.
            </p>
            <div className="mt-10 flex items-center justify-center gap-4">
              <Link href="/register" className="btn-primary text-base px-8 py-4">
                Get Started
              </Link>
              <Link href="/login" className="btn-secondary text-base px-8 py-4">
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Features */}
      <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-3">
          {[
            {
              icon: Vote,
              title: "Vote Together",
              desc: "Create polls to decide where to eat. Everyone gets a say.",
            },
            {
              icon: ClipboardList,
              title: "Easy Ordering",
              desc: "Browse the menu and select what you want. Simple and fast.",
            },
            {
              icon: Users,
              title: "Track Everything",
              desc: "Admin dashboard shows who ordered what, totals, and more.",
            },
          ].map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border border-stone-200 bg-white p-8 card-hover"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50">
                <f.icon className="h-6 w-6 text-brand-600" />
              </div>
              <h3 className="text-lg font-semibold text-stone-900">{f.title}</h3>
              <p className="mt-2 text-sm text-stone-500">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
