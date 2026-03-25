"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Camera, Save } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { api, getImageUrl } from "@/lib/api";
import { getInitials } from "@/lib/utils";

export default function ProfilePage() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", age: "", gender: "", company: "" });
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) router.push("/login");
    if (user) {
      setForm({
        name: user.name,
        age: user.age?.toString() || "",
        gender: user.gender || "",
        company: user.company || "",
      });
    }
  }, [user, authLoading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("name", form.name);
      if (form.age) formData.append("age", form.age);
      formData.append("gender", form.gender);
      formData.append("company", form.company);
      if (photo) formData.append("photo", photo);
      await api.updateProfile(formData);
      await refreshUser();
      toast("Profile updated!");
    } catch (err: any) {
      toast(err.message || "Failed to update", "error");
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  const currentPhoto = photoPreview || getImageUrl(user.photo);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 page-enter">
      <h1 className="text-2xl font-bold text-stone-900">Profile</h1>
      <p className="mt-1 text-sm text-stone-500">Manage your account details</p>

      <div className="mt-8 rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Photo */}
          <div className="flex items-center gap-6">
            <label className="group cursor-pointer">
              <div className="relative h-24 w-24 rounded-2xl overflow-hidden border-2 border-stone-200 transition-colors group-hover:border-brand-400">
                {currentPhoto ? (
                  <img src={currentPhoto} alt={user.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center gradient-brand text-xl font-bold text-white">
                    {getInitials(user.name)}
                  </div>
                )}
                <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Camera className="h-6 w-6 text-white" />
                </div>
              </div>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setPhoto(f);
                    setPhotoPreview(URL.createObjectURL(f));
                  }
                }}
                className="hidden"
              />
            </label>
            <div>
              <p className="font-semibold text-stone-900">{user.name}</p>
              <p className="text-sm text-stone-500">{user.email}</p>
              <span className="mt-1 inline-block rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                {user.role}
              </span>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-stone-700">Full Name</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input-base"
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-stone-700">Age</label>
              <input
                type="number"
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
                className="input-base"
                min={1}
                max={120}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-stone-700">Gender</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="input-base"
              >
                <option value="">Select</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-stone-700">Company</label>
              <input
                type="text"
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                className="input-base"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? (
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save Changes
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
