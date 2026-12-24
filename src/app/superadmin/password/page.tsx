"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const passwordSchema = z.object({
  newPassword: z.string().min(6, "Password must be at least 6 characters"),
});

const adminPasswordSchema = z.object({
  adminId: z.string(),
  newPassword: z.string().min(6, "Password must be at least 6 characters"),
});

const studentPasswordSchema = z.object({
  studentCode: z.string(),
  facultyId: z.string().optional(),
  semesterId: z.string().optional(),
  newPassword: z.string().min(6, "Password must be at least 6 characters"),
});

interface Admin {
  id: string;
  email: string;
}

interface Student {
  id: string;
  userId: string;
  name: string;
  studentCode: string;
}

const SuperAdminPasswordPage = () => {
  const { toast } = useToast();
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [faculties, setFaculties] = useState<{ id: string; name: string }[]>([]);
  const [semesters, setSemesters] = useState<{ id: string; name: string }[]>([]);

  const myPasswordForm = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      newPassword: "",
    },
  });

  const adminPasswordForm = useForm({
    resolver: zodResolver(adminPasswordSchema),
    defaultValues: {
      adminId: "",
      newPassword: "",
    },
  });

  const studentPasswordForm = useForm({
    resolver: zodResolver(studentPasswordSchema),
    defaultValues: {
      studentCode: "",
      facultyId: "",
      semesterId: "",
      newPassword: "",
    },
  });

  useEffect(() => {
    const fetchAdmins = async () => {
      const res = await fetch("/api/superadmin/admins");
      const data = await res.json();
      if (data.success) {
        setAdmins(data.data);
      }
    };

    const fetchStudents = async () => {
      const res = await fetch("/api/superadmin/students");
      const data = await res.json();
      if (data.success) {
        setStudents(data.data);
      }
    };

    const fetchFaculties = async () => {
      const res = await fetch("/api/public/faculties");
      const data = await res.json();
      if (data.success) {
        setFaculties(data.data);
      }
    };

    const fetchSemesters = async () => {
      const res = await fetch("/api/public/semesters");
      const data = await res.json();
      if (data.success) {
        setSemesters(data.data);
      }
    };

    fetchFaculties();
    fetchSemesters();
    fetchAdmins();
    fetchStudents();
  }, []);

  const onMyPasswordSubmit = async (values: { newPassword: string }) => {
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (data.success) {
      toast({ title: "Success", description: "Password changed successfully." });
      myPasswordForm.reset();
    } else {
      toast({ title: "Error", description: data.error.message });
    }
  };

  const onAdminPasswordSubmit = async (values: { adminId: string; newPassword: string }) => {
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...values, userId: values.adminId }),
    });
    const data = await res.json();
    if (data.success) {
      toast({ title: "Success", description: "Admin password changed successfully." });
      adminPasswordForm.reset();
    } else {
      toast({ title: "Error", description: data.error.message });
    }
  };

  const onStudentPasswordSubmit = async (values: z.infer<typeof studentPasswordSchema>) => {
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentCode: values.studentCode, newPassword: values.newPassword }),
    });
    const data = await res.json();
    if (data.success) {
      toast({ title: "Success", description: "Student password changed successfully." });
      studentPasswordForm.reset();
    } else {
      toast({ title: "Error", description: data.error.message });
    }
  };

  return (
    <div className="container mx-auto p-4">
      <Card>
        <CardHeader>
          <CardTitle>Password Management</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="my-password">
            <TabsList>
              <TabsTrigger value="my-password">My Password</TabsTrigger>
              <TabsTrigger value="admin-password">Admin Password</TabsTrigger>
              <TabsTrigger value="student-password">Student Password</TabsTrigger>
            </TabsList>
            <TabsContent value="my-password">
              <Form {...myPasswordForm}>
                <form onSubmit={myPasswordForm.handleSubmit(onMyPasswordSubmit)} className="space-y-4">
                  <FormField
                    control={myPasswordForm.control}
                    name="newPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>New Password</FormLabel>
                        <FormControl>
                          <Input type="password" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit">Change Password</Button>
                </form>
              </Form>
            </TabsContent>
            <TabsContent value="admin-password">
              <Form {...adminPasswordForm}>
                <form onSubmit={adminPasswordForm.handleSubmit(onAdminPasswordSubmit)} className="space-y-4">
                  <FormField
                    control={adminPasswordForm.control}
                    name="adminId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Select Admin</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select an admin" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {admins.map((admin) => (
                              <SelectItem key={admin.id} value={admin.id}>
                                {admin.email}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={adminPasswordForm.control}
                    name="newPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>New Password</FormLabel>
                        <FormControl>
                          <Input type="password" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit">Change Admin Password</Button>
                </form>
              </Form>
            </TabsContent>
            <TabsContent value="student-password">
              <Form {...studentPasswordForm}>
                <form onSubmit={studentPasswordForm.handleSubmit(onStudentPasswordSubmit)} className="space-y-4">
                  <FormField
                    control={studentPasswordForm.control}
                    name="studentCode"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Select Student</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select a student" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {students.map((student) => (
                              <SelectItem key={student.studentCode} value={student.studentCode}>
                                {student.name} ({student.studentCode})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={studentPasswordForm.control}
                    name="facultyId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Faculty</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select a faculty" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {faculties.map((faculty) => (
                              <SelectItem key={faculty.id} value={faculty.id}>
                                {faculty.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={studentPasswordForm.control}
                    name="semesterId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Semester</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select a semester" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {semesters.map((semester) => (
                              <SelectItem key={semester.id} value={semester.id}>
                                {semester.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={studentPasswordForm.control}
                    name="newPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>New Password</FormLabel>
                        <FormControl>
                          <Input type="password" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit">Change Student Password</Button>
                </form>
              </Form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};

export default SuperAdminPasswordPage;