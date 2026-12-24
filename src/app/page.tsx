"use client"

import { useRouter } from "next/navigation"
import { useState, useEffect } from "react"
import Image from "next/image"

export default function RoleSelectionPage() {
  const router = useRouter()
  const [isVisible, setIsVisible] = useState(false)
  const [showContact, setShowContact] = useState(false)

  useEffect(() => {
    setIsVisible(true)
  }, [])

  const handleRoleSelect = (path: string) => {
    router.push(path)
  }

  const roles = [
    {
      id: "student",
      title: "STUDENT",
      description: "Continue your academic journey",
      path: "/login/student",
      icon: "👤",
    },
    {
      id: "admin",
      title: "ADMINISTRATOR",
      description: "Manage academic operations",
      path: "/login/admin",
      icon: "🛡️",
    },
    {
      id: "superadmin",
      title: "SUPER ADMIN",
      description: "System administration and configuration",
      path: "/login/superadmin",
      icon: "⚙️",
    },
  ]

  const contacts = [
    {
      id: "whatsapp",
      title: "WHATSAPP",
      description: "+252 63 4210013",
      icon: "💬",
      action: () => window.open("https://wa.me/252634210013", "_blank"),
      color: "emerald",
    },
    {
      id: "phone",
      title: "CALL",
      description: "+252 63 4210013",
      icon: "📞",
      action: () => (window.location.href = "tel:+252634210013"),
      color: "pink",
    },
    {
      id: "email",
      title: "EMAIL",
      description: "theunityuniversity@gmail.com",
      icon: "✉️",
      action: () => (window.location.href = "mailto:theunityuniversity@gmail.com"),
      color: "emerald",
    },
    {
      id: "website",
      title: "WEBSITE",
      description: "www.tuu.university",
      icon: "🌐",
      action: () => window.open("https://www.tuu.university", "_blank"),
      color: "pink",
    },
  ]

  return (
    <div className="min-h-screen bg-gray-50 overflow-hidden relative flex items-center justify-center p-4">
      <div className="absolute inset-0 opacity-50">
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-pink-500/30 rounded-full blur-3xl"></div>
      </div>

      {/* Main Card Container */}
      <div
        className={`relative z-10 w-full max-w-5xl bg-white rounded-3xl shadow-2xl transition-all duration-1000 transform ${
          isVisible ? "scale-100 opacity-100" : "scale-95 opacity-0"
        }`}
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
          {/* Left Side - Branding */}
          <div className="p-8 lg:p-12 border-b lg:border-b-0 lg:border-r border-gray-200 flex flex-col justify-between bg-white">
            <div>
              <div className="flex items-center gap-3 mb-8">
                <div className="w-20 h-20 relative flex items-center justify-center flex-shrink-0">
                  <Image
                   src="/university-seal.png"
                    alt="Unity University Logo"
                    width={80}
                    height={80}
                    className="object-contain"
                  />
                </div>
                <div>
                  <h1 className="text-sm font-bold text-black tracking-wider">UNITY UNIVERSITY</h1>
                  <p className="text-xs text-gray-600">AFRICA&apos;S PIONEER UNIVERSITY</p>
                </div>
              </div>

              {/* Tagline */}
              <div className="mb-8">
                <h2 className="text-4xl lg:text-5xl font-black leading-tight">
                  <span className="text-black">SHAPING</span>
                  <br />
                  <span className="text-black">AFRICA&apos;S</span>
                  <br />
                  <span className="text-pink-500">FUTURE</span> <span className="text-teal-500">LEADERS</span>
                </h2>
              </div>

          

              {/* Description */}
              <p className="text-sm text-gray-700 leading-relaxed mb-4">
                A pan-African, research-driven institution committed to developing ethical leaders and innovative
                thinkers across the continent
              </p>
              <p className="text-xs text-gray-600">Developed by: The Bug Slayers</p>
            </div>
          </div>

          <div className="p-8 lg:p-12 flex flex-col justify-center bg-white">
            <div className="mb-8">
              <p className="text-xs text-gray-500 uppercase tracking-widest mb-2 font-semibold">WELCOME BACK</p>
              <p className="text-xs text-gray-600">Select your role to access the portal</p>
            </div>

            <button
              onClick={() => router.push("/login/student")}
              className="w-full mb-6 px-6 py-4 bg-gradient-to-r from-pink-500 via-pink-500 to-purple-600 rounded-full text-white font-bold text-sm uppercase tracking-wide hover:shadow-lg hover:shadow-pink-500/50 transition-all duration-300 flex items-center justify-center gap-2 group"
            >
              <span>LAUNCH PORTAL</span>
              <svg
                className="w-4 h-4 group-hover:translate-x-1 transition-transform"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
            </button>

            {/* Role Selection Cards */}
            <div className="space-y-3">
              {roles.map((role) => (
                <button
                  key={role.id}
                  onClick={() => handleRoleSelect(role.path)}
                  className="w-full px-4 py-4 border-2 border-gray-300 hover:border-gray-400 rounded-xl bg-white hover:bg-gray-50 transition-all duration-300 text-left group shadow-sm hover:shadow-md"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 flex items-center justify-center text-lg">{role.icon}</div>
                    <div>
                      <p className="text-sm font-bold text-black uppercase">{role.title}</p>
                      <p className="text-xs text-gray-600">{role.description}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            <div className="mt-6 text-center">
              <button
                onClick={() => setShowContact(true)}
                className="text-xs text-pink-500 hover:text-pink-600 transition-colors underline font-medium"
              >
                Don&apos;t have an account? Contact us
              </button>
            </div>
          </div>
        </div>
      </div>

      {showContact && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border-2 border-gray-200 p-8 max-w-md w-full shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-black">GET IN TOUCH</h2>
              <button
                onClick={() => setShowContact(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors text-xl"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-gray-600 mb-6">Contact us through your preferred channel</p>

            {/* Contact Options Grid */}
            <div className="space-y-3">
              {contacts.map((contact) => (
                <button
                  key={contact.id}
                  onClick={() => {
                    contact.action()
                    setShowContact(false)
                  }}
                  className={`w-full px-4 py-3 rounded-lg border-2 transition-all duration-300 hover:scale-105 flex items-center gap-3 group ${
                    contact.color === "pink"
                      ? "border-pink-400 hover:border-pink-500 bg-pink-50 hover:bg-pink-100"
                      : "border-teal-400 hover:border-teal-500 bg-teal-50 hover:bg-teal-100"
                  }`}
                >
                  <span className="text-xl">{contact.icon}</span>
                  <div className="text-left">
                    <p
                      className={`text-xs font-bold uppercase tracking-wide ${contact.color === "pink" ? "text-pink-600" : "text-teal-600"}`}
                    >
                      {contact.title}
                    </p>
                    <p className="text-xs text-gray-600">{contact.description}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}