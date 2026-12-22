"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession, destroySession } from "@/lib/auth";

const loginSchema = z.object({
  username: z.string().trim().min(1, "Username is required"),
  password: z.string().trim().min(1, "Password is required"),
});

export async function loginAction(input: {
  username: string;
  password: string;
}) {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  let user;
  try {
    user = await prisma.user.findUnique({
      where: { username: parsed.data.username.toLowerCase() },
    });
  } catch (err) {
    console.error("[loginAction DB Error]", err);
    return {
      error:
        "Server နှင့် ချိတ်ဆက်ရန် ခဏကြာနေပါသည် — အင်တာနက်လိုင်းစစ်ပြီး ပြန်ကြိုးစားပါ။",
    };
  }

  if (!user) {
    return { error: "Account does not exist or invalid password" };
  }

  const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!valid) {
    return { error: "Invalid password" };
  }

  if (!user.isActive) {
    return {
      error:
        "ဤအကောင့်ကို Admin မှ ယာယီပိတ်ထားပါသည် (Account Suspended) — Admin သို့ ဆက်သွယ်ပါ။",
    };
  }

  await prisma.user
    .update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    })
    .catch(() => {});

  await createSession({ userId: user.id, role: user.role });
  redirect("/");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}
