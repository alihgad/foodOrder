"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Plus,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { api, getImageUrl } from "@/lib/api";
import { formatDate, cn, getInitials } from "@/lib/utils";

export default function MenusPage() {
  const { user, loading: authLoading, isAdmin } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const [menus, setMenus] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [name, setName] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const clearImagePreview = useCallback(() => {
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }
    setImage(null);
    setImagePreview(null);
  }, [imagePreview]);

  useEffect(() => {
    return () => {
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
      return;
    }
    if (!user) return;
    api
      .getRestaurantMenus()
      .then((data) => setMenus(data.menus))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user, authLoading, router]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }
      setImage(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!image) {
      toast("Please select an image", "error");
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("name", name);
      formData.append("image", image);
      const { menu } = await api.uploadRestaurantMenu(formData);
      setMenus((prev) => [menu, ...prev]);
      setShowUpload(false);
      setName("");
      clearImagePreview();
      toast("Menu uploaded!");
    } catch (err: any) {
      toast(err.message || "Upload failed", "error");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteRestaurantMenu(id);
      setMenus((prev) => prev.filter((m) => m.id !== id));
      toast("Menu deleted");
    } catch (err: any) {
      toast(err.message || "Delete failed", "error");
    }
    setConfirmDelete(null);
  };

  if (authLoading || loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 page-enter">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Restaurant Menus</h1>
          <p className="mt-1 text-sm text-stone-500">
            Browse and upload restaurant menu images
          </p>
        </div>
        <button onClick={() => setShowUpload(true)} className="btn-primary">
          <Plus className="h-4 w-4" />
          Upload Menu
        </button>
      </div>

      {/* Gallery */}
      {menus.length === 0 ? (
        <div className="mt-16 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-stone-100">
            <BookOpen className="h-8 w-8 text-stone-400" />
          </div>
          <h3 className="mt-4 font-semibold text-stone-900">No menus yet</h3>
          <p className="mt-1 text-sm text-stone-500">
            Upload a restaurant menu image to get started
          </p>
          <button
            onClick={() => setShowUpload(true)}
            className="btn-secondary mt-4 inline-flex text-sm"
          >
            <Upload className="h-4 w-4" />
            Upload Menu
          </button>
        </div>
      ) : (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {menus.map((menu, idx) => (
            <div
              key={menu.id}
              className="group rounded-2xl border border-stone-200 bg-white overflow-hidden card-hover"
            >
              {/* Image */}
              <div
                className="relative aspect-[4/3] cursor-pointer overflow-hidden"
                onClick={() => setLightbox(idx)}
              >
                <img
                  src={getImageUrl(menu.image)!}
                  alt={menu.name}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                  <ZoomIn className="h-6 w-6 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow-lg" />
                </div>
              </div>

              {/* Info */}
              <div className="px-4 py-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-stone-900 truncate">
                    {menu.name}
                  </h3>
                  {isAdmin && (
                    <button
                      onClick={() => setConfirmDelete(menu.id)}
                      className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  {menu.uploadedBy.photo ? (
                    <img
                      src={getImageUrl(menu.uploadedBy.photo)!}
                      alt={menu.uploadedBy.name}
                      className="h-5 w-5 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-100 text-[9px] font-bold text-brand-700">
                      {getInitials(menu.uploadedBy.name)}
                    </div>
                  )}
                  <span className="text-xs text-stone-500 truncate">
                    {menu.uploadedBy.name}
                  </span>
                  <span className="text-xs text-stone-300">·</span>
                  <span className="text-xs text-stone-400">
                    {formatDate(menu.createdAt)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload Modal */}
      {showUpload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 animate-fade-in">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl animate-scale-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-stone-900">
                Upload Menu
              </h3>
              <button
                onClick={() => {
                  setShowUpload(false);
                  setName("");
                  clearImagePreview();
                }}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-600 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpload} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-stone-700">
                  Restaurant Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input-base"
                  placeholder="e.g. Pizza Palace"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-stone-700">
                  Menu Image
                </label>
                {imagePreview ? (
                  <div className="relative rounded-xl overflow-hidden border border-stone-200">
                    <img
                      src={imagePreview}
                      alt="Preview"
                      className="w-full max-h-64 object-contain bg-stone-50"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        clearImagePreview();
                      }}
                      className="absolute top-2 right-2 rounded-lg bg-white/90 p-1.5 text-stone-500 hover:text-red-600 shadow-sm transition-colors"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-stone-300 py-10 hover:border-brand-400 hover:bg-brand-50/30 transition-colors">
                    <Upload className="h-8 w-8 text-stone-400" />
                    <span className="mt-2 text-sm text-stone-500">
                      Click to upload image
                    </span>
                    <span className="mt-0.5 text-xs text-stone-400">
                      JPG, PNG, WebP up to 5MB
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowUpload(false);
                    setName("");
                    clearImagePreview();
                  }}
                  className="btn-secondary flex-1 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading || !image}
                  className="btn-primary flex-1 text-sm"
                >
                  {uploading ? (
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  ) : (
                    <>
                      <Upload className="h-4 w-4" />
                      Upload
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightbox !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 animate-fade-in"
          onClick={() => setLightbox(null)}
        >
          <button
            onClick={() => setLightbox(null)}
            className="absolute top-4 right-4 rounded-lg bg-white/10 p-2 text-white hover:bg-white/20 transition-colors"
          >
            <X className="h-6 w-6" />
          </button>

          {menus.length > 1 && (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((lightbox - 1 + menus.length) % menus.length);
                }}
                className="absolute left-4 rounded-lg bg-white/10 p-2 text-white hover:bg-white/20 transition-colors"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((lightbox + 1) % menus.length);
                }}
                className="absolute right-4 rounded-lg bg-white/10 p-2 text-white hover:bg-white/20 transition-colors"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          )}

          <div
            className="max-h-[90vh] max-w-[90vw] animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={getImageUrl(menus[lightbox].image)!}
              alt={menus[lightbox].name}
              className="max-h-[85vh] max-w-full rounded-lg object-contain"
            />
            <p className="mt-3 text-center text-sm font-medium text-white">
              {menus[lightbox].name}
            </p>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 animate-fade-in">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl animate-scale-in">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 mx-auto">
              <Trash2 className="h-6 w-6 text-red-600" />
            </div>
            <h3 className="mt-4 text-center text-lg font-semibold text-stone-900">
              Delete Menu?
            </h3>
            <p className="mt-1 text-center text-sm text-stone-500">
              This will permanently remove this menu image.
            </p>
            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setConfirmDelete(null)}
                className="btn-secondary flex-1 text-sm"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(confirmDelete)}
                className="btn-danger flex-1 text-sm"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
