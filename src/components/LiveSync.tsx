"use client";

import { useEffect } from "react";
import { subscribeLiveSync } from "@/lib/live-sync";
import { useLamha } from "@/store/lamha-store";

/** لا يعرض شيئاً؛ يزامن بيانات Supabase مع المتجر في الوضع الفعلي فقط. */
export function LiveSync() {
  const mode = useLamha((state) => state.mode);
  const role = useLamha((state) => state.role);
  const pickup = useLamha((state) => state.pickup);
  const setLiveData = useLamha((state) => state.setLiveData);
  const pickupKey = pickup ? `${pickup.lat},${pickup.lng}` : "";

  useEffect(() => {
    if (mode !== "live") return;
    return subscribeLiveSync(role, pickup, (snapshot) => {
      setLiveData(snapshot);
    });
    // pickupKey يضمن إعادة الاشتراك عند تغيّر موقع الانطلاق فقط.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, role, pickupKey, setLiveData]);

  return null;
}
