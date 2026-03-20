"use client"

import { useState, FormEvent } from "react"

import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { apiClient, type ContributionPayload, type ContributionType } from "@/lib/api-client"
import { useTranslation } from "@/hooks/use-translation"

type SubmissionStatus = "idle" | "success" | "error"

interface ContributionFormState {
  itemType: ContributionType
  name: string
  city: string
  address: string
  description: string
  imageInput: string
  contactName: string
  contactEmail: string
}

const CONTRIBUTION_TYPES: ContributionType[] = ["destination", "festival", "activity", "hotel", "restaurant"]
const TYPE_LABELS: Record<ContributionType, string> = {
  destination: "common.destinations",
  festival: "common.festivals",
  activity: "common.activities",
  hotel: "common.hotels",
  restaurant: "common.restaurants",
}

const INITIAL_FORM: ContributionFormState = {
  itemType: "destination",
  name: "",
  city: "",
  address: "",
  description: "",
  imageInput: "",
  contactName: "",
  contactEmail: "",
}

export default function ContributePage() {
  const { t, isLoaded } = useTranslation()
  const [formState, setFormState] = useState<ContributionFormState>(INITIAL_FORM)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [status, setStatus] = useState<SubmissionStatus>("idle")
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  if (!isLoaded) return null

  const handleChange = (field: keyof ContributionFormState, value: string) => {
    setFormState((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsSubmitting(true)
    setStatus("idle")
    setErrorMessage(null)

    const imageUrls = formState.imageInput
      .split(/[\n,]/)
      .map((url) => url.trim())
      .filter(Boolean)

    const payload: ContributionPayload = {
      itemType: formState.itemType,
      name: formState.name.trim(),
      city: formState.city.trim(),
      address: formState.address.trim(),
      description: formState.description.trim() || undefined,
      imageUrls,
      contactName: formState.contactName.trim() || undefined,
      contactEmail: formState.contactEmail.trim() || undefined,
    }

    try {
      await apiClient.submitContribution(payload)
      setStatus("success")
      setFormState((prev) => ({ ...INITIAL_FORM, itemType: prev.itemType }))
    } catch (error) {
      setStatus("error")
      setErrorMessage(error instanceof Error ? error.message : null)
    } finally {
      setIsSubmitting(false)
    }
  }

  const contributionGuidelines = [
    t("contribute.guidelinesItem1"),
    t("contribute.guidelinesItem2"),
    t("contribute.guidelinesItem3"),
    t("contribute.guidelinesItem4"),
  ]

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <section className="border-b border-border bg-gradient-to-b from-primary/5 to-background py-12 md:py-16">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
            <span className="inline-flex items-center rounded-full border border-primary/20 bg-primary/5 px-4 py-1 text-xs font-semibold uppercase tracking-widest text-primary">
              {t("contribute.heroBadge")}
            </span>
            <h1 className="mt-6 text-3xl font-bold text-foreground sm:text-4xl md:text-5xl">
              {t("contribute.heroTitle")}
            </h1>
            <p className="mt-4 text-base text-foreground/70 sm:text-lg">
              {t("contribute.heroSubtitle")}
            </p>
          </div>
        </section>

        <section className="py-12 md:py-16">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-3 lg:gap-10 lg:px-8">
            <div className="lg:col-span-2">
              <div className="rounded-3xl border border-border bg-background shadow-sm">
                <div className="border-b border-border px-6 py-6 md:px-10">
                  <h2 className="text-2xl font-semibold text-foreground">{t("contribute.formTitle")}</h2>
                  <p className="mt-2 text-sm text-foreground/70">{t("contribute.formDescription")}</p>
                  <p className="mt-1 text-xs text-foreground/60">{t("contribute.requiredHint")}</p>
                </div>

                <div className="px-6 py-8 md:px-10">
                  {status === "success" && (
                    <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-800" role="status">
                      <p className="font-semibold">{t("contribute.successTitle")}</p>
                      <p className="text-sm">{t("contribute.successDescription")}</p>
                    </div>
                  )}
                  {status === "error" && (
                    <div className="mb-6 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-destructive" role="alert">
                      <p className="font-semibold">{t("contribute.errorTitle")}</p>
                      <p className="text-sm">{errorMessage || t("contribute.errorDescription")}</p>
                    </div>
                  )}

                  <form className="space-y-6" onSubmit={handleSubmit}>
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-foreground" htmlFor="itemType">
                        {t("contribute.typeLabel")}*
                      </label>
                      <select
                        id="itemType"
                        className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm text-foreground focus:border-primary focus:outline-none"
                        value={formState.itemType}
                        onChange={(event) => handleChange("itemType", event.target.value)}
                        required
                      >
                        {CONTRIBUTION_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {t(TYPE_LABELS[type])}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid gap-6 md:grid-cols-2">
                      <div>
                        <label className="mb-2 block text-sm font-semibold text-foreground" htmlFor="name">
                          {t("contribute.nameLabel")}*
                        </label>
                        <input
                          id="name"
                          type="text"
                          value={formState.name}
                          onChange={(event) => handleChange("name", event.target.value)}
                          required
                          className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm text-foreground focus:border-primary focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-2 block text-sm font-semibold text-foreground" htmlFor="city">
                          {t("contribute.cityLabel")}*
                        </label>
                        <input
                          id="city"
                          type="text"
                          value={formState.city}
                          onChange={(event) => handleChange("city", event.target.value)}
                          required
                          className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm text-foreground focus:border-primary focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold text-foreground" htmlFor="address">
                        {t("contribute.addressLabel")}*
                      </label>
                      <input
                        id="address"
                        type="text"
                        value={formState.address}
                        onChange={(event) => handleChange("address", event.target.value)}
                        required
                        className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm text-foreground focus:border-primary focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold text-foreground" htmlFor="description">
                        {t("contribute.descriptionLabel")}
                      </label>
                      <textarea
                        id="description"
                        value={formState.description}
                        onChange={(event) => handleChange("description", event.target.value)}
                        rows={4}
                        className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm text-foreground focus:border-primary focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold text-foreground" htmlFor="imageUrls">
                        {t("contribute.imagesLabel")}
                      </label>
                      <textarea
                        id="imageUrls"
                        value={formState.imageInput}
                        onChange={(event) => handleChange("imageInput", event.target.value)}
                        rows={3}
                        placeholder={t("contribute.imagesHint")}
                        className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm text-foreground focus:border-primary focus:outline-none"
                      />
                      <p className="mt-2 text-xs text-foreground/60">{t("contribute.imagesHint")}</p>
                    </div>

                    <div className="grid gap-6 md:grid-cols-2">
                      <div>
                        <label className="mb-2 block text-sm font-semibold text-foreground" htmlFor="contactName">
                          {t("contribute.contactNameLabel")}
                        </label>
                        <input
                          id="contactName"
                          type="text"
                          value={formState.contactName}
                          onChange={(event) => handleChange("contactName", event.target.value)}
                          className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm text-foreground focus:border-primary focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-2 block text-sm font-semibold text-foreground" htmlFor="contactEmail">
                          {t("contribute.contactEmailLabel")}
                        </label>
                        <input
                          id="contactEmail"
                          type="email"
                          value={formState.contactEmail}
                          onChange={(event) => handleChange("contactEmail", event.target.value)}
                          className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm text-foreground focus:border-primary focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end">
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="inline-flex items-center justify-center rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-all hover:bg-primary/90 disabled:opacity-60"
                      >
                        {isSubmitting ? t("contribute.submitting") : t("contribute.submit")}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>

            <aside className="space-y-6">
              <div className="rounded-3xl border border-border bg-muted/30 p-6 shadow-sm">
                <h3 className="text-xl font-semibold text-foreground">{t("contribute.sidebarTitle")}</h3>
                <p className="mt-3 text-sm text-foreground/70">{t("contribute.sidebarDescription")}</p>
                <div className="mt-6 space-y-4">
                  <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
                    <p className="text-sm font-semibold text-primary">{t("contribute.sidebarStat1Title")}</p>
                    <p className="text-sm text-foreground/80">{t("contribute.sidebarStat1Description")}</p>
                  </div>
                  <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
                    <p className="text-sm font-semibold text-primary">{t("contribute.sidebarStat2Title")}</p>
                    <p className="text-sm text-foreground/80">{t("contribute.sidebarStat2Description")}</p>
                  </div>
                </div>
                <div className="mt-8 border-t border-border pt-6">
                  <h4 className="text-sm font-semibold uppercase tracking-widest text-foreground/70">
                    {t("contribute.guidelinesTitle")}
                  </h4>
                  <ul className="mt-4 space-y-3 text-sm text-foreground/80">
                    {contributionGuidelines.map((item, index) => (
                      <li key={index} className="flex gap-3">
                        <span className="mt-1 h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </aside>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
