"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  UtensilsCrossed,
  Mail,
  Lock,
  User,
  Building,
  Camera,
  ArrowRight,
  CheckCircle,
  Eye,
  EyeOff,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useLanguage } from "@/context/LanguageContext";

export default function RegisterPage() {
  const [form, setForm] = useState({
    email: "",
    password: "",
    name: "",
    age: "",
    gender: "",
    company: "",
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [success, setSuccess] = useState(false);
  const { register } = useAuth();
  const { toast } = useToast();
  const { t } = useLanguage();

  useEffect(() => {
    return () => {
      if (photoPreview) {
        URL.revokeObjectURL(photoPreview);
      }
    };
  }, [photoPreview]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhoto(file);
      if (photoPreview) URL.revokeObjectURL(photoPreview);
      setPhotoPreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("email", form.email);
      formData.append("password", form.password);
      formData.append("name", form.name);
      if (form.age) formData.append("age", form.age);
      if (form.gender) formData.append("gender", form.gender);
      if (form.company) formData.append("company", form.company);
      if (photo) formData.append("photo", photo);

      await register(formData);
      setSuccess(true);
    } catch (err: any) {
      toast(err.message || t.auth.register.registrationFailed, "error");
    } finally {
      setLoading(false);
    }
  };

  const update = (field: string, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  if (success) {
    return (
      <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-4">
        <div className="w-full max-w-md animate-fade-in text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100">
            <CheckCircle className="h-7 w-7 text-emerald-600" />
          </div>
          <h1 className="text-2xl font-bold text-stone-900">{t.auth.register.checkEmail}</h1>
          <p className="mt-2 text-sm text-stone-500">
            {t.auth.register.verificationLink}{" "}
            <strong className="text-stone-700">{form.email}</strong>.{" "}
            {t.auth.register.clickLink}
          </p>
          <Link href="/login" className="btn-primary mt-6 inline-flex">
            {t.auth.register.goToLogin}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-4 py-12">
      <div className="w-full max-w-md animate-fade-in">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl gradient-brand shadow-lg shadow-brand-500/25">
            <UtensilsCrossed className="h-7 w-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-stone-900">{t.auth.register.title}</h1>
          <p className="mt-1 text-sm text-stone-500">{t.auth.register.subtitle}</p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="flex justify-center">
              <label className="group cursor-pointer">
                <div className="relative h-20 w-20 overflow-hidden rounded-2xl border-2 border-dashed border-stone-300 transition-colors group-hover:border-brand-400">
                  {photoPreview ? (
                    <img src={photoPreview} alt="Preview" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center">
                      <Camera className="h-6 w-6 text-stone-400 transition-colors group-hover:text-brand-500" />
                      <span className="mt-1 text-[10px] text-stone-400">{t.auth.register.photo}</span>
                    </div>
                  )}
                </div>
                <input type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
              </label>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-stone-700">{t.auth.register.fullName}</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => update("name", e.target.value)}
                  className="input-base pl-10"
                  placeholder={t.auth.register.fullNamePlaceholder}
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-stone-700">{t.auth.register.email}</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => update("email", e.target.value)}
                  className="input-base pl-10"
                  placeholder={t.auth.login.emailPlaceholder}
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-stone-700">{t.auth.register.password}</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={(e) => update("password", e.target.value)}
                  className="input-base pl-10 pr-10"
                  placeholder={t.auth.register.passwordPlaceholder}
                  minLength={6}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 transition-colors hover:text-stone-600"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-stone-700">{t.auth.register.age}</label>
                <input
                  type="number"
                  value={form.age}
                  onChange={(e) => update("age", e.target.value)}
                  className="input-base"
                  placeholder="25"
                  min={1}
                  max={120}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-stone-700">{t.auth.register.gender}</label>
                <select
                  value={form.gender}
                  onChange={(e) => update("gender", e.target.value)}
                  className="input-base"
                >
                  <option value="">{t.auth.register.genderSelect}</option>
                  <option value="male">{t.auth.register.genderMale}</option>
                  <option value="female">{t.auth.register.genderFemale}</option>
                  <option value="other">{t.auth.register.genderOther}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-stone-700">{t.auth.register.company}</label>
              <div className="relative">
                <Building className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={form.company}
                  onChange={(e) => update("company", e.target.value)}
                  className="input-base pl-10"
                  placeholder={t.auth.register.companyPlaceholder}
                />
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? (
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
              ) : (
                <>
                  {t.auth.register.createAccount}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-stone-500">
          {t.auth.register.hasAccount}{" "}
          <Link href="/login" className="font-semibold text-brand-600 hover:text-brand-700">
            {t.auth.register.signIn}
          </Link>
        </p>
      </div>
    </div>
  );
}
