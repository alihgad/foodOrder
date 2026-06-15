"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, MapPin, NotebookText, Pencil, Phone, Plus, Trash2, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useToast } from "@/context/ToastContext";
import { api } from "@/lib/api";
import type { RestaurantContact } from "@/lib/types";

type ContactForm = { restaurantName: string; phone: string; address: string; notes: string };
const emptyForm: ContactForm = { restaurantName: "", phone: "", address: "", notes: "" };

export default function RestaurantContactsPage() {
  const router = useRouter();
  const { user, loading: authLoading, isAdmin } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();
  const text = t.restaurantContacts;
  const [contacts, setContacts] = useState<RestaurantContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<RestaurantContact | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<RestaurantContact | null>(null);
  const [form, setForm] = useState<ContactForm>(emptyForm);

  useEffect(() => {
    if (!authLoading && !user) router.push("/login");
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user) return;
    api.getRestaurantContacts()
      .then(({ contacts }) => setContacts(contacts))
      .catch((error) => toast(error.message, "error"))
      .finally(() => setLoading(false));
  }, [user, toast]);

  const closeForm = () => {
    setShowForm(false);
    setEditing(null);
    setForm(emptyForm);
  };

  const openEdit = (contact: RestaurantContact) => {
    setEditing(contact);
    setForm({
      restaurantName: contact.restaurantName,
      phone: contact.phone,
      address: contact.address || "",
      notes: contact.notes || "",
    });
    setShowForm(true);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const { contact } = await api.updateRestaurantContact(editing.id, form);
        setContacts((items) => items.map((item) => item.id === contact.id ? contact : item));
        toast(text.contactUpdated);
      } else {
        const { contact } = await api.createRestaurantContact(form);
        setContacts((items) => [...items, contact].sort((a, b) => a.restaurantName.localeCompare(b.restaurantName)));
        toast(text.contactAdded);
      }
      closeForm();
    } catch (error: any) {
      toast(error.message || t.common.failed, "error");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!confirmDelete) return;
    try {
      await api.deleteRestaurantContact(confirmDelete.id);
      setContacts((items) => items.filter((item) => item.id !== confirmDelete.id));
      setConfirmDelete(null);
      toast(text.contactDeleted);
    } catch (error: any) {
      toast(error.message || t.common.failed, "error");
    }
  };

  if (authLoading || loading) {
    return <div className="flex min-h-[50vh] items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" /></div>;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 sm:text-3xl">{text.title}</h1>
          <p className="mt-1 text-stone-500">{text.subtitle}</p>
        </div>
        <button onClick={() => setShowForm(true)} className="btn-primary self-start"><Plus className="h-4 w-4" />{text.addContact}</button>
      </div>

      {contacts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-16 text-center">
          <Phone className="mx-auto h-10 w-10 text-stone-300" />
          <h2 className="mt-4 font-semibold text-stone-800">{text.noContacts}</h2>
          <p className="mt-1 text-sm text-stone-500">{text.emptyState}</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {contacts.map((contact) => (
            <article key={contact.id} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Building2 className="h-5 w-5" /></div>
                  <h2 className="truncate font-semibold text-stone-900">{contact.restaurantName}</h2>
                </div>
                {isAdmin && <div className="flex shrink-0 gap-1">
                  <button onClick={() => openEdit(contact)} className="rounded-lg p-2 text-stone-400 hover:bg-stone-100 hover:text-brand-600" aria-label={text.editContact}><Pencil className="h-4 w-4" /></button>
                  <button onClick={() => setConfirmDelete(contact)} className="rounded-lg p-2 text-stone-400 hover:bg-red-50 hover:text-red-600" aria-label={text.deleteContact}><Trash2 className="h-4 w-4" /></button>
                </div>}
              </div>
              <a href={`tel:${contact.phone}`} className="mt-5 flex items-center gap-2 text-sm font-medium text-brand-700 hover:underline" dir="ltr"><Phone className="h-4 w-4" />{contact.phone}</a>
              {contact.address && <p className="mt-3 flex items-start gap-2 text-sm text-stone-600"><MapPin className="mt-0.5 h-4 w-4 shrink-0" />{contact.address}</p>}
              {contact.notes && <p className="mt-3 flex items-start gap-2 text-sm text-stone-600"><NotebookText className="mt-0.5 h-4 w-4 shrink-0" />{contact.notes}</p>}
              <p className="mt-5 border-t border-stone-100 pt-3 text-xs text-stone-400">{text.createdBy} {contact.createdBy.name}</p>
            </article>
          ))}
        </div>
      )}

      {showForm && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
        <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-stone-900">{editing ? text.editContact : text.addContact}</h2>
            <button onClick={closeForm} className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100"><X className="h-5 w-5" /></button>
          </div>
          <form onSubmit={submit} className="space-y-4">
            <Field label={text.restaurantName}><input className="input-base" required maxLength={120} value={form.restaurantName} onChange={(event) => setForm({ ...form, restaurantName: event.target.value })} placeholder={text.restaurantNamePlaceholder} /></Field>
            <Field label={text.phone}><input className="input-base" required maxLength={40} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder={text.phonePlaceholder} dir="ltr" /></Field>
            <Field label={text.address}><input className="input-base" maxLength={300} value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} placeholder={text.addressPlaceholder} /></Field>
            <Field label={text.notes}><textarea className="input-base min-h-24 resize-y" maxLength={1000} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder={text.notesPlaceholder} /></Field>
            <div className="flex gap-3 pt-2">
              <button type="button" onClick={closeForm} className="btn-secondary flex-1">{text.cancel}</button>
              <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" /> : text.save}</button>
            </div>
          </form>
        </div>
      </div>}

      {confirmDelete && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
        <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl">
          <Trash2 className="mx-auto h-10 w-10 text-red-500" />
          <h2 className="mt-4 text-lg font-semibold text-stone-900">{text.deleteContact}</h2>
          <p className="mt-1 text-sm text-stone-500">{text.deleteContactDesc}</p>
          <div className="mt-6 flex gap-3">
            <button onClick={() => setConfirmDelete(null)} className="btn-secondary flex-1">{text.cancel}</button>
            <button onClick={remove} className="btn-danger flex-1">{t.common.delete}</button>
          </div>
        </div>
      </div>}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><label className="mb-1.5 block text-sm font-medium text-stone-700">{label}</label>{children}</div>;
}
