"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { HelpCircle, Bug, Mail, MessageSquare } from "lucide-react"
import { createTicket } from "@/lib/api/tickets"
import { showToast } from "@/lib/utils/toast"
import { Loader2 } from "lucide-react"

export default function HelpCenterPage() {
  const [type, setType] = useState<"general" | "help" | "bug">("general")
  const [subject, setSubject] = useState("")
  const [description, setDescription] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [systemStatus, setSystemStatus] = useState<{
    status: "operational" | "degraded" | "down"
    message: string
    updated_at: string
  } | null>(null)

  useEffect(() => {
    const fetchSystemStatus = async () => {
      try {
        const response = await fetch("/api/system-status")
        if (response.ok) {
          const data = await response.json()
          setSystemStatus(data)
        }
      } catch (error) {
        console.error("Failed to fetch system status:", error)
      }
    }
    fetchSystemStatus()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!subject.trim() || !description.trim()) {
      showToast("Please fill in all fields", "error")
      return
    }

    setIsSubmitting(true)
    try {
      await createTicket({ type, subject, description })
      showToast("Ticket submitted successfully! We'll get back to you soon.", "success")
      setSubject("")
      setDescription("")
    } catch (error: any) {
      showToast(error.message || "Failed to submit ticket", "error")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">Help Center</h1>
        <p className="text-muted-foreground">
          Get help, report bugs, or contact us directly
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Submit a Ticket</CardTitle>
            <CardDescription>
              Choose the type of ticket and describe your issue
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="type">Ticket Type</Label>
                <Select value={type} onValueChange={(value: any) => setType(value)}>
                  <SelectTrigger id="type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="general">
                      <div className="flex items-center gap-2">
                        <MessageSquare className="h-4 w-4" />
                        General
                      </div>
                    </SelectItem>
                    <SelectItem value="help">
                      <div className="flex items-center gap-2">
                        <HelpCircle className="h-4 w-4" />
                        Help
                      </div>
                    </SelectItem>
                    <SelectItem value="bug">
                      <div className="flex items-center gap-2">
                        <Bug className="h-4 w-4" />
                        Bug Report
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="subject">Subject</Label>
                <Input
                  id="subject"
                  placeholder="Brief description of your issue"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  placeholder="Please provide as much detail as possible..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={6}
                  required
                />
              </div>

              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Submit Ticket
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Contact Us Directly
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Prefer to email us directly? Send us a message at:
            </p>
            <a
              href="mailto:hi@seekter.co"
              className="text-primary hover:underline font-medium"
            >
              hi@seekter.co
            </a>
            {systemStatus && (
              <div className="mt-4 pt-4 border-t">
                <div className="flex items-center gap-2 text-sm">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      systemStatus.status === "operational"
                        ? "bg-green-500"
                        : systemStatus.status === "degraded"
                        ? "bg-yellow-500"
                        : "bg-red-500"
                    }`}
                  />
                  <span className="font-medium">System Status: {systemStatus.message}</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Last updated: {new Date(systemStatus.updated_at).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric"
                  })}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Ticket Types</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h4 className="font-medium mb-1 flex items-center gap-2">
                <HelpCircle className="h-4 w-4" />
                General
              </h4>
              <p className="text-sm text-muted-foreground">
                General questions, feedback, or inquiries
              </p>
            </div>
            <div>
              <h4 className="font-medium mb-1 flex items-center gap-2">
                <HelpCircle className="h-4 w-4" />
                Help
              </h4>
              <p className="text-sm text-muted-foreground">
                Need assistance with using the platform
              </p>
            </div>
            <div>
              <h4 className="font-medium mb-1 flex items-center gap-2">
                <Bug className="h-4 w-4" />
                Bug Report
              </h4>
              <p className="text-sm text-muted-foreground">
                Report a bug or technical issue
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
