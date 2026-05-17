"use client"

import { useState, useMemo, useEffect } from "react"
import { MapPin, Calendar, Clock, Users, Car, FileText, Phone, User, Tag, Percent, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import type { TripData } from "@/app/trips/page"

const SERVICE_TYPES = [
  { id: "turistico", name: "Servicio Turistico", description: "Tours y traslados a destinos turisticos" },
  { id: "interdepartamental", name: "Viajes Interdepartamentales", description: "Traslados entre departamentos" },
  { id: "local", name: "Traslados Locales", description: "Movilidad rapida dentro de Rivas" },
  { id: "programada", name: "Recogida Programada", description: "Recogida en hoteles, terminales o aeropuertos" }
]

interface TripBookingFormProps {
  onBook: (data: TripData) => void
}

export function TripBookingForm({ onBook }: TripBookingFormProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [destinations, setDestinations] = useState<any[]>([])
  const [loadingDestinations, setLoadingDestinations] = useState(true)

  const [couponCode, setCouponCode] = useState("")
  const [couponApplied, setCouponApplied] = useState<string | null>(null)
  const [couponDiscount, setCouponDiscount] = useState(0)
  const [couponError, setCouponError] = useState("")
  const [validatingCoupon, setValidatingCoupon] = useState(false)
  const [submitError, setSubmitError] = useState("")

  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [origin, setOrigin] = useState("")
  const [destination, setDestination] = useState("")
  const [date, setDate] = useState("")
  const [time, setTime] = useState("")
  const [passengers, setPassengers] = useState("1")

  // 👇 FIX: serviceType SIN useSearchParams
  const [serviceType, setServiceType] = useState("turistico")

  const [notes, setNotes] = useState("")

  const PRICE_PER_KM = 5

  // Load destinations
  useEffect(() => {
    async function fetchDestinations() {
      try {
        const response = await fetch("/api/destinations")
        const data = await response.json()
        setDestinations(Array.isArray(data) ? data : [])
      } catch (error) {
        console.error(error)
      } finally {
        setLoadingDestinations(false)
      }
    }
    fetchDestinations()
  }, [])

  // Load user info
  useEffect(() => {
    const savedName = localStorage.getItem("userName")
    const savedPhone = localStorage.getItem("userPhone")
    if (savedName) setName(savedName)
    if (savedPhone) setPhone(savedPhone)
  }, [])

  // 👇 FIX: leer query params SIN useSearchParams (SSR safe)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const serviceParam = params.get("service")

    if (serviceParam && SERVICE_TYPES.find(s => s.id === serviceParam)) {
      setServiceType(serviceParam)
    } else {
      setServiceType("turistico")
    }
  }, [])

  const selectedDestination = useMemo(() => {
    return destinations.find(d => d.id === destination)
  }, [destination, destinations])

  const estimatedPrice = selectedDestination?.price_usd || 0

  const finalPrice = useMemo(() => {
    const discount = estimatedPrice * (couponDiscount / 100)
    return estimatedPrice - discount
  }, [estimatedPrice, couponDiscount])

  // Coupon
  const handleApplyCoupon = async () => {
    const code = couponCode.trim().toUpperCase()
    if (!code) return

    setValidatingCoupon(true)

    try {
      const res = await fetch("/api/discount-codes/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code })
      })

      const data = await res.json()

      if (res.ok && data.valid) {
        setCouponApplied(code)
        setCouponDiscount(data.discount_percentage)
      } else {
        setCouponError(data.error || "Cupón inválido")
      }
    } catch {
      setCouponError("Error al validar cupón")
    } finally {
      setValidatingCoupon(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setSubmitError("")

    try {
      localStorage.setItem("userName", name)
      localStorage.setItem("userPhone", phone)

      const res = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceType,
          origin,
          destination: selectedDestination?.name || destination,
          passengers: Number(passengers),
          tripDate: date,
          tripTime: time,
          finalPrice
        })
      })

      const data = await res.json()

      if (!res.ok) throw new Error(data.error)

      onBook({
        id: data.trip.id,
        confirmationCode: data.trip.confirmation_code,
        name,
        phone,
        origin,
        destination,
        date,
        time,
        passengers: Number(passengers),
        serviceType,
        notes,
        finalPrice,
        priceUsd: estimatedPrice,
        distanceKm: selectedDestination?.distance_km || 0,
        status: data.trip.status,
        demoDriver: data.trip.demo_driver
      })

    } catch (err: any) {
      setSubmitError(err.message || "Error al crear viaje")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {submitError && <p className="text-red-500">{submitError}</p>}

      {/* SERVICE TYPE */}
      <div>
        <h3>Tipo de servicio</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {SERVICE_TYPES.map(s => (
            <button
              key={s.id}
              type="button"
              onClick={() => setServiceType(s.id)}
              className={serviceType === s.id ? "bg-blue-100" : ""}
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      {/* ORIGIN */}
      <input value={origin} onChange={e => setOrigin(e.target.value)} placeholder="Origen" />

      {/* DESTINATION */}
      <Select value={destination} onValueChange={setDestination}>
        <SelectTrigger>
          <SelectValue placeholder="Destino" />
        </SelectTrigger>
        <SelectContent>
          {destinations.map(d => (
            <SelectItem key={d.id} value={d.id}>
              {d.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* DATE / TIME */}
      <input type="date" value={date} onChange={e => setDate(e.target.value)} />
      <input type="time" value={time} onChange={e => setTime(e.target.value)} />

      {/* SUBMIT */}
      <Button disabled={isLoading}>
        {isLoading ? "Procesando..." : "Confirmar viaje"}
      </Button>
    </form>
  )
}