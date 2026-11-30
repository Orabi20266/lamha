"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  CarFront,
  CheckCircle2,
  FileCheck2,
  GraduationCap,
  KeyRound,
  MailCheck,
  Map as MapIcon,
  Phone,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";
import { adminConsoleDisabled } from "@/lib/admin-access";
import { DEMO_OTP } from "@/lib/demo-data";
import { liveIssueOtp, liveUploadDocument, liveVerifyOtp } from "@/lib/live-actions";
import { getSupabase } from "@/lib/supabase";
import type { AuthSession, DriverApplication, Role } from "@/lib/types";
import { CURRENT_DRIVER_ID, CURRENT_STUDENT_ID, useLamha } from "@/store/lamha-store";
import { Badge, Button, Field, TextInput } from "@/components/ui";

type AuthTab = "student" | "driver" | "login";
type Step = "form" | "otp" | "done";

const DOC_FIELDS: { key: keyof DriverApplication["documents"]; label: string; hint: string }[] = [
  { key: "idDocument", label: "صورة الهوية الشخصية", hint: "مجلد خاص" },
  { key: "drivingLicense", label: "رخصة القيادة", hint: "مجلد خاص" },
  { key: "vehicleRegistration", label: "رخصة المركبة", hint: "مجلد خاص" },
  { key: "vehiclePhoto", label: "صورة واضحة للمركبة", hint: "تظهر للطلاب" },
];

function allowedDomains() {
  return (process.env.NEXT_PUBLIC_UNIVERSITY_EMAIL_DOMAINS ?? "birzeit.edu,uni.edu")
    .split(",")
    .map((domain) => domain.trim().toLowerCase())
    .filter(Boolean);
}

function validateUniversityEmail(email: string) {
  const value = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return "أدخل بريداً إلكترونياً صحيحاً.";
  const domain = value.split("@")[1];
  const accepted = allowedDomains().some((allowed) => domain === allowed || domain.endsWith(`.${allowed}`));
  return accepted ? "" : `يجب أن ينتهي البريد بنطاق جامعي معتمد: ${allowedDomains().join("، ")}`;
}

function validatePhone(phone: string) {
  return /^0?5\d{8}$/.test(phone.replace(/[\s\-()]/g, "")) ? "" : "أدخل رقم جوال صحيحاً يبدأ بـ 05، مثل 059XXXXXXX.";
}

export default function AuthPage() {
  const router = useRouter();
  const { mode, setSession, addApplication, setActorIds } = useLamha();
  const [tab, setTab] = useState<AuthTab>("student");
  const [step, setStep] = useState<Step>("form");
  const [emailVerified, setEmailVerified] = useState(false);
  const [otp, setOtp] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    studentNumber: "",
    loginRole: "student" as "student" | "driver",
    vehicleType: "سيارة",
    vehicleModel: "",
    plate: "",
    totalSeats: "4",
  });
  const [docs, setDocs] = useState<Record<string, string>>({});
  const [userId, setUserId] = useState<string | null>(null);

  const update = (key: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const handleFile = (key: string, event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setErrors((current) => ({ ...current, [key]: "الحد الأقصى لحجم الملف 8 ميجابايت." }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setDocs((current) => ({ ...current, [key]: String(reader.result) }));
    reader.readAsDataURL(file);
  };

  const validate = () => {
    const next: Record<string, string> = {};
    const add = (key: string, message: string) => {
      if (message) next[key] = message;
    };
    add("name", form.name.trim().length < 3 ? "أدخل الاسم الكامل (3 أحرف على الأقل)." : "");
    if (tab === "student") add("email", validateUniversityEmail(form.email));
    else
      add(
        "email",
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email) ? "" : "أدخل بريداً إلكترونياً صحيحاً.",
      );
    add("phone", validatePhone(form.phone));
    add("password", form.password.length < 8 ? "كلمة المرور يجب ألا تقل عن 8 أحرف." : "");
    if (tab === "student") {
      add("studentNumber", /^\d{5}$/.test(form.studentNumber.trim()) ? "" : "رقم الطالب يجب أن يتكوّن من 5 أرقام.");
      add("studentCard", docs.studentCard ? "" : "ارفع صورة البطاقة الجامعية.");
    }
    if (tab === "driver") {
      add("vehicleModel", form.vehicleModel.trim() ? "" : "أدخل نوع وموديل المركبة.");
      add("plate", form.plate.trim() ? "" : "أدخل رقم اللوحة.");
      const seats = Number(form.totalSeats);
      add("totalSeats", Number.isInteger(seats) && seats >= 1 && seats <= 8 ? "" : "عدد المقاعد بين 1 و8.");
      DOC_FIELDS.forEach(({ key, label }) => {
        add(key, docs[key] ? "" : `ارفع ${label}.`);
      });
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (tab === "login") {
      const supabase = getSupabase();
      let signedInRole: Role = mode === "demo" ? form.loginRole : "student";
      if (mode === "live" && supabase) {
        setBusy(true);
        const { data, error } = await supabase.auth.signInWithPassword({ email: form.email, password: form.password });
        setBusy(false);
        if (error) {
          setErrors({ password: "تعذّر تسجيل الدخول. تحقق من البريد وكلمة المرور." });
          return;
        }
        if (data.user) {
          setUserId(data.user.id);
          const userRole = data.user.app_metadata?.role as Role | undefined;
          signedInRole = userRole ?? "student";
          if (userRole === "driver") setActorIds(undefined, data.user.id);
          else if (userRole !== "admin") setActorIds(data.user.id, undefined);
        }
      } else if (mode === "demo") {
        if (signedInRole === "driver") setActorIds(undefined, CURRENT_DRIVER_ID);
        else setActorIds(CURRENT_STUDENT_ID, undefined);
      }
      setSession({
        name: form.name || (signedInRole === "driver" ? "خالد العمري" : "نورة العتيبي"),
        email: form.email || (signedInRole === "driver" ? "khaled@example.com" : "noura@birzeit.edu"),
        phone: form.phone || (signedInRole === "driver" ? "059 311 8890" : "059 412 4567"),
        role: signedInRole,
        studentNumber: signedInRole === "student" ? "24115" : undefined,
        emailVerified: true,
        phoneVerified: true,
      });
      router.push(signedInRole === "admin" && !adminConsoleDisabled ? "/supervisor-console" : "/");
      return;
    }
    if (!validate()) return;

    if (mode === "live") {
      const supabase = getSupabase();
      if (supabase) {
        setBusy(true);
        const { data, error } = await supabase.auth.signUp({
          email: form.email,
          password: form.password,
          options: {
            data: {
              full_name: form.name,
              phone: form.phone,
              role: tab === "driver" ? "driver" : "student",
              student_number: tab === "student" ? form.studentNumber.trim() : null,
            },
          },
        });
        if (error) {
          setBusy(false);
          setErrors({ email: error.message });
          return;
        }
        const newUserId = data.user?.id;
        if (!newUserId) {
          setBusy(false);
          setErrors({ email: "تعذّر إنشاء الحساب. حاول مرة أخرى." });
          return;
        }
        setUserId(newUserId);
        if (tab === "driver") setActorIds(undefined, newUserId);
        else setActorIds(newUserId, undefined);

        const role: Role = tab === "driver" ? "driver" : "student";
        const studentCardPath =
          tab === "student" && docs.studentCard
            ? await liveUploadDocument(newUserId, "studentCard", docs.studentCard)
            : null;
        const profileError = await supabase.from("users").insert({
          id: newUserId,
          full_name: form.name,
          email: form.email,
          phone: form.phone,
          role,
          student_number: tab === "student" ? form.studentNumber.trim() : null,
          student_card_path: studentCardPath,
          institution_email_domain: form.email.split("@")[1] ?? null,
          phone_verified_at: null,
        });
        if (profileError.error) {
          setBusy(false);
          setErrors({ email: "تعذّر حفظ الملف الشخصي. تحقق من البريد ورقم الجوال." });
          return;
        }
        if (tab === "driver") {
          const uploaded: Record<string, string> = {};
          for (const [key, dataUrl] of Object.entries(docs)) {
            uploaded[key] = await liveUploadDocument(newUserId, key, dataUrl);
          }
          const driverError = await supabase.from("driver_profiles").insert({
            user_id: newUserId,
            vehicle_type: form.vehicleType,
            vehicle_model: form.vehicleModel,
            plate_number: form.plate,
            total_seats: Number(form.totalSeats),
            available_seats: Number(form.totalSeats),
            id_document_path: uploaded.idDocument ?? null,
            license_document_path: uploaded.drivingLicense ?? null,
            vehicle_registration_path: uploaded.vehicleRegistration ?? null,
            vehicle_photo_path: uploaded.vehiclePhoto ?? null,
            status: "pending",
          });
          if (driverError.error) {
            setBusy(false);
            setErrors({ plate: "تعذّر حفظ بيانات السائق. تحقق من رقم اللوحة." });
            return;
          }
        }
        const otpResult = await liveIssueOtp(form.phone);
        setBusy(false);
        if (!otpResult.ok) {
          setErrors({ phone: "تعذّر إرسال رمز التحقق. تأكد من تفعيل الجلسة بعد التسجيل." });
          return;
        }
      }
    }
    setStep("otp");
  };

  const verifyOtp = async () => {
    const code = otp.replace(/\s/g, "");
    if (mode === "live") {
      const verified = await liveVerifyOtp(form.phone, code);
      if (!verified) {
        setErrors({ otp: "الرمز غير صحيح أو منتهي الصلاحية. أعد المحاولة." });
        return;
      }
    } else if (code !== DEMO_OTP) {
      setErrors({ otp: `الرمز غير صحيح. الرمز التجريبي هو ${DEMO_OTP}.` });
      return;
    }
    setErrors({});
    setStep("done");
  };

  const finish = async () => {
    const role: Role = tab === "driver" ? "driver" : "student";
    const id = userId ?? `local-${Date.now()}`;

    // في الوضع الفعلي حُفظ الملف الشخصي والوثائق وتجزئة الـ OTP قبل شاشة التحقق،
    // لذا يكفي هنا فتح الجلسة وإنشاء الطلب التجريبي في لوحة السائق.
    setSession({
      name: form.name,
      email: form.email,
      phone: form.phone,
      role,
      studentNumber: tab === "student" ? form.studentNumber.trim() : undefined,
      emailVerified,
      phoneVerified: true,
    });
    if (tab === "driver") {
      const application: DriverApplication = {
        id,
        name: form.name,
        email: form.email,
        phone: form.phone,
        vehicleType: form.vehicleType,
        vehicleModel: form.vehicleModel,
        plate: form.plate,
        totalSeats: Number(form.totalSeats),
        documents: {
          idDocument: docs.idDocument,
          drivingLicense: docs.drivingLicense,
          vehicleRegistration: docs.vehicleRegistration,
          vehiclePhoto: docs.vehiclePhoto,
        },
        status: "pending",
        submittedAt: Date.now(),
      };
      addApplication(application);
      setActorIds(undefined, id);
    } else {
      setActorIds(id, undefined);
    }
    router.push("/");
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas p-4">
      <div className="request-card w-full max-w-3xl overflow-hidden">
        <div className="nav-shell -mx-4 -mt-4 px-4 md:-mx-6 md:-mt-6 md:px-6">
          <Link href="/" className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-navy-900 text-emerald-400">
              <MapIcon size={22} />
            </span>
            <span>
              <span className="heading-6 block leading-tight text-navy-900">لمحة</span>
              <span className="caption-2 text-ink-muted">حساب جديد بدقائق</span>
            </span>
          </Link>
          <Link href="/" className="caption-2 mr-auto inline-flex items-center gap-1 text-ink-muted hover:text-ink">
            العودة للخريطة <ArrowRight size={15} />
          </Link>
        </div>

        <div className="pt-6">
          {step === "form" && (
            <>
              <div className="mb-6 flex flex-wrap gap-2">
                {([
                  { key: "student", label: "تسجيل طالب", icon: GraduationCap },
                  { key: "driver", label: "تسجيل سائق", icon: CarFront },
                  { key: "login", label: "تسجيل الدخول", icon: KeyRound },
                ] as const).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.key}
                      onClick={() => { setTab(item.key); setErrors({}); }}
                      data-active={tab === item.key ? "true" : undefined}
                      className="chip flex-1 justify-center text-sm"
                    >
                      <Icon size={16} /> {item.label}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={submit} className="space-y-4">
                {tab !== "login" && (
                  <Field label="الاسم الكامل" error={errors.name}>
                    <TextInput value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="مثال: نورة العتيبي" />
                  </Field>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label={tab === "student" ? "البريد الجامعي الرسمي" : "البريد الإلكتروني"}
                    error={errors.email}
                    hint={tab === "student" ? `النطاقات المقبولة: ${allowedDomains().join("، ")}` : undefined}
                  >
                    <TextInput type="email" dir="ltr" value={form.email} onChange={(event) => update("email", event.target.value)} placeholder="name@uni.edu" />
                  </Field>
                  <Field label="رقم الجوال" error={errors.phone}>
                    <TextInput type="tel" dir="ltr" value={form.phone} onChange={(event) => update("phone", event.target.value)} placeholder="059XXXXXXX" />
                  </Field>
                </div>

                {tab === "student" && (
                  <div className="surface-card space-y-4 p-4">
                    <Field label="الرقم الجامعي" error={errors.studentNumber} hint="خمسة أرقام بالضبط">
                      <TextInput
                        dir="ltr"
                        inputMode="numeric"
                        maxLength={5}
                        value={form.studentNumber}
                        onChange={(event) => update("studentNumber", event.target.value.replace(/\D/g, ""))}
                        placeholder="24115"
                      />
                    </Field>
                    <label className="flex items-center gap-3 rounded-lg border border-dashed border-line bg-soft p-3 hover:border-line-input">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white text-navy-900 shadow-card">
                        <UploadCloud size={18} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="caption-2 block text-ink">صورة البطاقة الجامعية</span>
                        <span className="caption-5 text-ink-muted">
                          {docs.studentCard ? "تم اختيار الملف" : "مجلد خاص · JPG أو PNG · 8 ميجابايت كحد أقصى"}
                        </span>
                        {errors.studentCard && <span className="caption-5 block text-rose-600">{errors.studentCard}</span>}
                      </span>
                      <input type="file" accept="image/*" className="hidden" onChange={(event) => handleFile("studentCard", event)} />
                    </label>
                  </div>
                )}

                {tab === "login" && mode === "demo" && (
                  <div className="flex flex-wrap gap-2">
                    {(["student", "driver"] as const).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => update("loginRole", key)}
                        data-active={form.loginRole === key ? "true" : undefined}
                        className="chip flex-1 justify-center text-sm"
                      >
                        {key === "student" ? "دخول تجريبي كطالب" : "دخول تجريبي كسائق"}
                      </button>
                    ))}
                  </div>
                )}

                <Field label="كلمة المرور" error={errors.password} hint="8 أحرف على الأقل">
                  <TextInput type="password" dir="ltr" value={form.password} onChange={(event) => update("password", event.target.value)} placeholder="••••••••" />
                </Field>

                {tab === "driver" && (
                  <div className="surface-card space-y-4 p-4">
                    <div className="grid gap-4 sm:grid-cols-3">
                      <Field label="نوع المركبة">
                        <select
                          value={form.vehicleType}
                          onChange={(event) => update("vehicleType", event.target.value)}
                          className="h-11 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none transition-[border-color,box-shadow] duration-300 ease-lamha placeholder:text-line-input focus:border-navy-900 focus:ring-2 focus:ring-navy-900/10"
                        >
                          <option>سيارة</option>
                          <option>دفع رباعي</option>
                          <option>ميني فان</option>
                        </select>
                      </Field>
                      <Field label="الموديل" error={errors.vehicleModel}>
                        <TextInput value={form.vehicleModel} onChange={(event) => update("vehicleModel", event.target.value)} placeholder="كامري 2023" />
                      </Field>
                      <Field label="عدد المقاعد" error={errors.totalSeats}>
                        <TextInput type="number" min={1} max={8} value={form.totalSeats} onChange={(event) => update("totalSeats", event.target.value)} />
                      </Field>
                    </div>
                    <Field label="رقم اللوحة" error={errors.plate}>
                      <TextInput value={form.plate} onChange={(event) => update("plate", event.target.value)} placeholder="أ ب ج ٤٢٩١" />
                    </Field>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {DOC_FIELDS.map((doc) => (
                        <label key={doc.key} className="flex items-center gap-3 rounded-lg border border-dashed border-line bg-soft p-3 hover:border-line-input">
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white text-navy-900 shadow-card">
                            <UploadCloud size={18} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="caption-2 block text-ink">{doc.label}</span>
                            <span className="caption-5 text-ink-muted">{docs[doc.key] ? "تم اختيار الملف" : doc.hint}</span>
                            {errors[doc.key] && <span className="caption-5 block text-rose-600">{errors[doc.key]}</span>}
                          </span>
                          <input type="file" accept="image/*,application/pdf" className="hidden" onChange={(event) => handleFile(doc.key, event)} />
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <Button type="submit" size="lg" className="w-full" disabled={busy}>
                  {busy ? "جارٍ الإرسال..." : tab === "login" ? "دخول" : "إرسال رمز التحقق"}
                </Button>
              </form>
            </>
          )}

          {step === "otp" && (
            <div className="mx-auto max-w-md py-4 text-center">
              <span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-xl bg-soft text-navy-900"><Phone size={26} /></span>
              <h1 className="heading-5 text-ink">تحقق من رقم الجوال</h1>
              <p className="body-4 mt-2 text-ink-muted">أرسلنا رمزاً من 6 أرقام إلى {form.phone}. لا يمكنك متابعة التسجيل بدونه.</p>
              <TextInput
                dir="ltr"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))}
                placeholder="000000"
                className="mt-6 text-center text-lg tracking-[0.5em]"
              />
              {errors.otp && <p className="caption-2 mt-2 text-rose-700">{errors.otp}</p>}
              <p className="caption-2 mt-3 text-ink-muted">الرمز التجريبي: <span dir="ltr" className="font-semibold text-navy-900">{DEMO_OTP}</span></p>
              <Button className="mt-5 w-full" onClick={verifyOtp}>تحقق من الرمز</Button>
              <button onClick={() => setStep("form")} className="caption-2 mt-4 text-ink-muted hover:text-ink">تعديل البيانات</button>
            </div>
          )}

          {step === "done" && (
            <div className="mx-auto max-w-md py-6 text-center">
              <span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-xl bg-soft text-navy-900"><CheckCircle2 size={28} /></span>
              <h1 className="heading-5 text-ink">تم توثيق الجوال</h1>
              <p className="body-4 mt-2 text-ink-muted">الخطوة الأخيرة: فعّل بريدك الإلكتروني ثم ادخل إلى حسابك.</p>
              <div className="field-row mt-5 justify-between py-3">
                <span className="caption-2 flex items-center gap-2 text-navy-800"><MailCheck size={17} className="text-emerald-600" /> رابط التفعيل أُرسل إلى {form.email}</span>
                {emailVerified ? (
                  <Badge tone="success"><BadgeCheck size={14} /> مُفعّل</Badge>
                ) : (
                  <Button size="sm" variant="secondary" onClick={() => setEmailVerified(true)}>تفعيل الآن</Button>
                )}
              </div>
              {tab === "driver" && (
                <p className="caption-2 mt-4 flex items-center justify-center gap-2 text-ink-muted">
                  <FileCheck2 size={16} /> سيبدأ حسابك بحالة «قيد المراجعة» حتى يعتمده المشرف.
                </p>
              )}
              <div className="mt-6 flex items-center justify-center gap-2 text-emerald-700">
                <ShieldCheck size={17} />
                <span className="caption-2">وثائق الهوية والرخص محفوظة في مجلد خاص لا يطلع عليه الطلاب.</span>
              </div>
              <Button size="lg" className="mt-6 w-full" disabled={!emailVerified} onClick={finish}>
                {tab === "driver" ? "إرسال الطلب للمراجعة" : "الدخول إلى لمحة"}
              </Button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
