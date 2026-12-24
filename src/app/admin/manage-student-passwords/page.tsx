"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { apiClient } from "@/lib/api/client";
import { ManageStudentPasswordsLayout } from "@/components/manage-student-passwords-layout";

const changeStudentPasswordSchema = z.object({
  faculty: z.string().min(1, "Faculty is required"),
  semester: z.coerce.number().int().min(1).max(9),
  newPassword: z.string().min(8, "Password must be at least 8 characters long"),
});

type ChangeStudentPasswordForm = z.infer<typeof changeStudentPasswordSchema>;

export default function ManageStudentPasswordsPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [faculties, setFaculties] = useState<Array<{ id: string; name: string; displayName: string }>>([]);

  const form = useForm<ChangeStudentPasswordForm>({
    resolver: zodResolver(changeStudentPasswordSchema),
  });

  useEffect(() => {
    async function getFaculties() {
      try {
        const res = await apiClient.get("/api/admin/faculties");
        if (res.success && res.data) {
          interface FacultyData {
            id: string;
            name: string;
            displayName: string;
          }
          setFaculties((res.data as FacultyData[]).map((faculty: FacultyData) => ({
            id: faculty.id,
            name: faculty.name,
            displayName: faculty.displayName
          })));
        }
      } catch (error) {
        console.error("Failed to fetch faculties", error);
      }
    }

    getFaculties();
  }, []);

  const onSubmit = async (data: ChangeStudentPasswordForm) => {
    setLoading(true);
    try {
      await apiClient.post("/api/auth/change-password", data);
      toast({
        title: "Success",
        description: "Student passwords have been reset successfully.",
      });
      form.reset();
    } catch {
      toast({
        title: "Error",
        description: "Failed to reset student passwords.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <ManageStudentPasswordsLayout>
      <Card>
        <CardHeader>
          <CardTitle>Manage Student Passwords</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <Label htmlFor="faculty">Faculty</Label>
              <Select onValueChange={(value) => form.setValue("faculty", value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a faculty" />
                </SelectTrigger>
                <SelectContent>
                  {faculties.map((faculty) => (
                    <SelectItem key={faculty.id} value={faculty.id}>
                      {faculty.displayName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="semester">Semester</Label>
              <Input id="semester" type="number" {...form.register("semester")} />
            </div>
            <div>
              <Label htmlFor="newPassword">New Password</Label>
              <Input id="newPassword" type="password" {...form.register("newPassword")} />
            </div>
            <Button type="submit" disabled={loading}>
              {loading ? "Resetting..." : "Reset Passwords"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </ManageStudentPasswordsLayout>
  );
}