"use client"

import { useEffect } from "react"

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

const isField = (el: EventTarget | null): el is Field => el instanceof HTMLElement && el.matches("input, select, textarea")

/**
 * Keeps `aria-invalid` in step with the browser's own `:user-invalid` state, for every form on the site (Chrome's guide
 * "accessible-error-announcement"). The red border comes from `:user-invalid` in globals.css; this is the part screen readers get:
 *
 *  - a field is `aria-invalid="false"` from the moment it takes focus until `:user-invalid` matches (an unset attribute makes Firefox and
 *    Safari call an empty `required` field invalid before anyone has touched it), and `"true"` from the moment the red border appears.
 *    Nothing is written to a field before the person focuses it: a form that React has not hydrated yet would otherwise report an
 *    attribute it did not render (a hydration mismatch);
 *  - a field with `data-error="<id>"` lists that element in `aria-describedby` only while it is invalid, and its message is read out
 *    through one polite live region when the person leaves the field (never from `aria-describedby` in the markup: that text is
 *    announced even when hidden);
 *  - a failed submit fires `invalid` on each failing field, so untouched required fields are flagged too, and the browser moves
 *    focus to the first of them, which makes the screen reader read its error.
 *
 * A field the page marks `aria-invalid="true"` itself (the checkout form's own messages) is left alone. Mounted once, in the shop layout;
 * it listens on the document, so forms that open later (a dialog, a sheet) are covered too. Renders nothing.
 */
export default function FormValidity() {
  useEffect(() => {
    const announcer = document.createElement("div")
    announcer.setAttribute("aria-live", "polite")
    announcer.className = "sr-only"
    document.body.append(announcer)

    let timer: ReturnType<typeof setTimeout> | undefined
    let announcedField: Field | undefined
    const flagged = new WeakSet<Field>() // fields this code marked invalid
    const announced = new WeakSet<Field>() // fields whose current error was announced, or read out by focus after a failed submit

    // list the field's error message (the id in data-error) in aria-describedby only while it is shown
    const linkError = (el: Field, shown: boolean) => {
      const errorId = el.dataset.error
      if (!errorId) return
      const ids = (el.getAttribute("aria-describedby") || "").split(/\s+/).filter((id) => id && id !== errorId)
      if (shown) ids.push(errorId)
      if (ids.length) el.setAttribute("aria-describedby", ids.join(" "))
      else el.removeAttribute("aria-describedby")
    }

    // the text a screen reader reads: icons' text alternatives in, aria-hidden text out
    const spoken = (node: Element) => {
      const copy = node.cloneNode(true) as Element
      copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove())
      copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => n.replaceWith(`${n.getAttribute("aria-label")}: `))
      return (copy.textContent || "").replace(/\s+/g, " ").trim()
    }

    const announce = (el: Field) => {
      const error = el.dataset.error ? document.getElementById(el.dataset.error) : null
      if (!error) return
      const label = el.labels?.[0] ? `${spoken(el.labels[0])}: ` : ""
      clearTimeout(timer)
      announcer.textContent = ""
      announcedField = el
      // wait until the screen reader has announced the field that receives focus next
      timer = setTimeout(() => { announcer.textContent = label + spoken(error) }, 500)
    }

    const sync = (el: Field, announceIt = false) => {
      const invalid = el.matches(":user-invalid")
      if (invalid) {
        if (announceIt && !announced.has(el)) {
          announce(el)
          announced.add(el)
        }
        el.setAttribute("aria-invalid", "true")
        linkError(el, true)
        flagged.add(el)
      } else if (flagged.has(el) || el.getAttribute("aria-invalid") !== "true") {
        el.setAttribute("aria-invalid", "false")
        linkError(el, false)
        flagged.delete(el)
        announced.delete(el)
        // a fixed field's announcement must not be found later when reading the page
        if (announcedField === el) {
          clearTimeout(timer)
          announcer.textContent = ""
        }
      }
    }

    // a field gets aria-invalid="false" when it takes focus (not on load: see above)
    const onFocusIn = (e: Event) => { if (isField(e.target) && !e.target.hasAttribute("aria-invalid")) e.target.setAttribute("aria-invalid", "false") }
    const onBlur = (e: Event) => { if (isField(e.target)) sync(e.target, true) }
    const onInput = (e: Event) => { if (isField(e.target) && e.target.hasAttribute("aria-invalid")) sync(e.target) }
    // checkboxes, radios and other controls that commit on 'change' can become invalid without losing focus
    const onChange = (e: Event) => { if (isField(e.target)) sync(e.target, true) }
    // 'invalid' does not bubble; focus moving to the first invalid field announces its error, so these are not announced
    const onInvalid = (e: Event) => { if (isField(e.target)) { announced.add(e.target); sync(e.target) } }
    // reset clears :user-invalid after the 'reset' event, so update each field afterwards
    const onReset = (e: Event) => {
      const form = e.target as HTMLFormElement
      setTimeout(() => [...form.elements].forEach((el) => { if (isField(el)) sync(el) }))
    }

    document.addEventListener("focusin", onFocusIn)
    document.addEventListener("blur", onBlur, true)
    document.addEventListener("input", onInput)
    document.addEventListener("change", onChange, true)
    document.addEventListener("invalid", onInvalid, true)
    document.addEventListener("reset", onReset, true)
    return () => {
      clearTimeout(timer)
      document.removeEventListener("focusin", onFocusIn)
      document.removeEventListener("blur", onBlur, true)
      document.removeEventListener("input", onInput)
      document.removeEventListener("change", onChange, true)
      document.removeEventListener("invalid", onInvalid, true)
      document.removeEventListener("reset", onReset, true)
      announcer.remove()
    }
  }, [])

  return null
}
