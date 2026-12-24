"use client";

import StudentChatInterface from "@/components/student-chat-interface";
import { useRouter } from "next/navigation";

export default function StudentHelpdeskPage() {
  const router = useRouter();
  return (
    <div className="h-screen">
      <StudentChatInterface 
        showBackButton={true}
        onBack={() => router.push("/student/dashboard")}
      />
    </div>
  );
}