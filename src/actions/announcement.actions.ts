"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

const announcementSchema = z.object({
  targetUserId: z.string().trim().optional(),
  message: z.string().trim().min(1, "စာသား ရိုက်ထည့်ပေးပါ"),
  type: z.enum(["GREETING", "INFO", "WARNING"]).default("GREETING"),
});

export async function saveAnnouncementAction(
  input: z.input<typeof announcementSchema>,
) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") {
      return { error: "Admin permission required" };
    }

    const parsed = announcementSchema.safeParse(input);
    if (!parsed.success) {
      return { error: parsed.error.issues[0].message };
    }

    const targetId =
      parsed.data.targetUserId && parsed.data.targetUserId !== "ALL"
        ? parsed.data.targetUserId
        : null;

    const existing = await prisma.systemAnnouncement.findFirst({
      where: { targetUserId: targetId },
      orderBy: { updatedAt: "desc" },
    });

    if (existing) {
      await prisma.systemAnnouncement.update({
        where: { id: existing.id },
        data: {
          message: parsed.data.message,
          type: parsed.data.type,
          isActive: true,
        },
      });
    } else {
      await prisma.systemAnnouncement.create({
        data: {
          targetUserId: targetId,
          message: parsed.data.message,
          type: parsed.data.type,
          isActive: true,
        },
      });
    }

    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Failed to save announcement",
    };
  }
}

export async function disableAnnouncementAction(id: string) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") {
      return { error: "Admin permission required" };
    }

    await prisma.systemAnnouncement.updateMany({
      where: { id },
      data: { isActive: false },
    });

    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Failed to disable announcement",
    };
  }
}