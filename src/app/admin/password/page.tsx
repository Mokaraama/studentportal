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
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(6, "Password must be at least 6 characters"),
});

const studentPasswordSchema = z.object({
  studentCode: z.string(),
  faculty: z.string(),
  semester: z.string(),
  shift: z.string(),
  newPassword: z.string().min(6, "Password must be at least 6 characters"),
});

interface Faculty {
  id: string;
  code: string;
  name: string;
  displayName: string;
}

interface Student {
  id: string;
  userId: string;
  name: string;
  studentCode: string;
  faculty: string;
  currentSemester: number;
  shift: string;
}

const AdminPasswordPage = () => {
  const { toast } = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<Student[]>([]);

  const myPasswordForm = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
    },
  });

  const studentPasswordForm = useForm({
    resolver: zodResolver(studentPasswordSchema),
    defaultValues: {
      studentCode: "",
      faculty: "",
      semester: "",
      shift: "",
      newPassword: "",
    },
  });

  useEffect(() => {
    const fetchStudents = async () => {
      const res = await fetch("/api/admin/students");
      const data = await res.json();
      if (data.success) {
        setStudents(data.data);
        setFilteredStudents(data.data);
      }
    };

    const fetchFaculties = async () => {
      const res = await fetch("/api/superadmin/faculties");
      const data = await res.json();
      if (data.success) {
        setFaculties(data.data);
      }
    };

    fetchStudents();
    fetchFaculties();
  }, []);

  const onMyPasswordSubmit = async (values: { currentPassword: string; newPassword: string }) => {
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

  // Filter students based on faculty, semester, and shift
  const filterStudents = (faculty: string, semester: string, shift: string) => {
    let filtered = students;
    
    if (faculty) {
      filtered = filtered.filter(student => student.faculty === faculty);
    }
    
    if (semester) {
      filtered = filtered.filter(student => student.currentSemester === parseInt(semester));
    }
    
    if (shift) {
      filtered = filtered.filter(student => student.shift === shift);
    }
    
    setFilteredStudents(filtered);
  };

  // Reset filters
  const resetFilters = () => {
    studentPasswordForm.setValue("faculty", "");
    studentPasswordForm.setValue("semester", "");
    studentPasswordForm.setValue("shift", "");
    studentPasswordForm.setValue("studentCode", "");
    setFilteredStudents(students);
  };

  const onStudentPasswordSubmit = async (values: { studentCode: string; faculty: string; semester: string; shift: string; newPassword: string }) => {
    const res = await fetch("/api/admin/users/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentCode: values.studentCode, newPassword: values.newPassword }),
    });
    const data = await res.json();
    if (data.success) {
      const temp = (data?.data?.newPassword) ? String(data.data.newPassword) : values.newPassword;
      toast({ title: "Password Reset", description: `Student password updated. Temporary password: ${temp}` });
      studentPasswordForm.reset();
    } else {
      const msg = data?.error?.message ? String(data.error.message) : "Failed to reset password";
      toast({ title: "Error", description: msg, variant: "destructive" });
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
              <TabsTrigger value="student-password">Student Password</TabsTrigger>
            </TabsList>
            <TabsContent value="my-password">
              <Form {...myPasswordForm}>
                <form onSubmit={myPasswordForm.handleSubmit(onMyPasswordSubmit)} className="space-y-4 max-w-sm">
                  <FormField
                    control={myPasswordForm.control}
                    name="currentPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Current Password</FormLabel>
                        <FormControl>
                          <Input type="password" {...field} className="h-9 w-full" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={myPasswordForm.control}
                    name="newPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>New Password</FormLabel>
                        <FormControl>
                          <Input type="password" {...field} className="h-9 w-full" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit">Change Password</Button>
                </form>
              </Form>
            </TabsContent>
            <TabsContent value="student-password">
              <Form {...studentPasswordForm}>
                <form onSubmit={studentPasswordForm.handleSubmit(onStudentPasswordSubmit)} className="space-y-4 max-w-xl">
                  <FormField
                    control={studentPasswordForm.control}
                    name="studentCode"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Select Student</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger className="h-9 w-full max-w-xs">
                              <SelectValue placeholder="Select a student" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {filteredStudents.map((student) => (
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
                    name="faculty"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Faculty</FormLabel>
                        <Select onValueChange={(value) => {
                          field.onChange(value);
                          const currentValues = studentPasswordForm.getValues();
                          filterStudents(value, currentValues.semester, currentValues.shift);
                        }} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger className="h-9 w-full max-w-xs">
                              <SelectValue placeholder="Select faculty" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {faculties.map((faculty) => (
                              <SelectItem key={faculty.code} value={faculty.code}>
                                {faculty.displayName}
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
                    name="semester"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Semester</FormLabel>
                        <Select onValueChange={(value) => {
                          field.onChange(value);
                          const currentValues = studentPasswordForm.getValues();
                          filterStudents(currentValues.faculty, value, currentValues.shift);
                        }} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger className="h-9 w-full max-w-xs">
                              <SelectValue placeholder="Select semester" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((semester) => (
                              <SelectItem key={semester} value={String(semester)}>
                                Semester {semester}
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
                    name="shift"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Shift</FormLabel>
                        <Select onValueChange={(value) => {
                          field.onChange(value);
                          const currentValues = studentPasswordForm.getValues();
                          filterStudents(currentValues.faculty, currentValues.semester, value);
                        }} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger className="h-9 w-full max-w-xs">
                              <SelectValue placeholder="Select shift" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="M">Morning (M)</SelectItem>
                            <SelectItem value="A">Afternoon (A)</SelectItem>
                            <SelectItem value="E">Evening (E)</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={resetFilters}
                    >
                      Reset Filters
                    </Button>
                    <span className="text-sm text-muted-foreground self-center">
                      {filteredStudents.length} student{filteredStudents.length !== 1 ? 's' : ''} found
                    </span>
                  </div>
                  <FormField
                    control={studentPasswordForm.control}
                    name="newPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>New Password</FormLabel>
                        <FormControl>
                          <Input type="password" {...field} className="h-9 w-full max-w-xs" />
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

export default AdminPasswordPage;