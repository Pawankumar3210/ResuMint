"use client";

import { useResume } from "@/hooks/use-resume";
import { Input } from "@/components/ui/input";
import {
  isPhoneCountryCodeOnly,
  isValidEmail,
  isValidPhone,
  isValidUrl,
  normalizeProfileUrl,
  cleanWhitespace,
  normalizeEmail,
} from "@/utils/resumeValidation";

export function PersonalDetailsSection() {
  const { resume, updatePersonal } = useResume();
  const p = resume.personal;

  const normalizePhone = (value: string) => {
    const cleaned = cleanWhitespace(value);
    return isPhoneCountryCodeOnly(cleaned) ? `${cleaned} ` : cleaned;
  };

  /** The phone field is prefilled with a country code, so clicking near
   *  the start of an otherwise-empty field would otherwise leave the
   *  caret before the code. Put it after the code so typing continues
   *  the number instead of prepending to it. */
  const focusPhoneAfterCountryCode = (input: HTMLInputElement) => {
    if (!isPhoneCountryCodeOnly(input.value)) return;
    if (!input.value.endsWith(" ")) {
      updatePersonal({ phone: `${input.value} ` });
    }
    requestAnimationFrame(() => {
      input.setSelectionRange(input.value.length, input.value.length);
    });
  };

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Input
        label="Full Name"
        value={p.fullName}
        onChange={(e) => updatePersonal({ fullName: e.target.value })}
        onBlur={() => updatePersonal({ fullName: cleanWhitespace(p.fullName) })}
        placeholder="Aarav Mehta"
        autoComplete="name"
      />
      <Input
        label="Email"
        type="email"
        value={p.email}
        onChange={(e) => updatePersonal({ email: e.target.value })}
        onBlur={() => updatePersonal({ email: normalizeEmail(p.email) })}
        placeholder="aarav.mehta@email.com"
        error={p.email && !isValidEmail(p.email) ? "Enter a valid email address." : undefined}
        autoComplete="email"
      />
      <Input
        label="Phone Number"
        value={p.phone}
        onChange={(e) => updatePersonal({ phone: e.target.value })}
        onBlur={() => updatePersonal({ phone: normalizePhone(p.phone) })}
        onFocus={(e) => focusPhoneAfterCountryCode(e.currentTarget)}
        onClick={(e) => focusPhoneAfterCountryCode(e.currentTarget)}
        placeholder="+91 98765 43210"
        error={
          p.phone && !isPhoneCountryCodeOnly(p.phone) && !isValidPhone(p.phone)
            ? "Enter a valid phone number (at least 10 digits)."
            : undefined
        }
        autoComplete="tel"
      />
      <Input
        label="Location"
        value={p.location}
        onChange={(e) => updatePersonal({ location: e.target.value })}
        onBlur={() => updatePersonal({ location: cleanWhitespace(p.location) })}
        placeholder="Bengaluru, KA"
        autoComplete="address-level2"
      />
      <Input
        label="LinkedIn"
        optional
        value={p.linkedin}
        onChange={(e) => updatePersonal({ linkedin: e.target.value })}
        onPaste={(e) => {
          const pasted = e.clipboardData.getData("text");
          if (pasted && /^(https?:\/\/|www\.)/i.test(pasted.trim())) {
            e.preventDefault();
            updatePersonal({ linkedin: normalizeProfileUrl(pasted) });
          }
        }}
        onBlur={() => updatePersonal({ linkedin: normalizeProfileUrl(p.linkedin) })}
        placeholder="linkedin.com/in/aaravmehta"
        error={p.linkedin && !isValidUrl(p.linkedin) ? "Enter a valid URL." : undefined}
      />
      <Input
        label="GitHub"
        optional
        value={p.github}
        onChange={(e) => updatePersonal({ github: e.target.value })}
        onPaste={(e) => {
          const pasted = e.clipboardData.getData("text");
          if (pasted && /^(https?:\/\/|www\.)/i.test(pasted.trim())) {
            e.preventDefault();
            updatePersonal({ github: normalizeProfileUrl(pasted) });
          }
        }}
        onBlur={() => updatePersonal({ github: normalizeProfileUrl(p.github) })}
        placeholder="github.com/aaravmehta"
        error={p.github && !isValidUrl(p.github) ? "Enter a valid URL." : undefined}
      />
      <Input
        label="Portfolio"
        optional
        value={p.portfolio}
        onChange={(e) => updatePersonal({ portfolio: e.target.value })}
        onPaste={(e) => {
          const pasted = e.clipboardData.getData("text");
          if (pasted && /^(https?:\/\/|www\.)/i.test(pasted.trim())) {
            e.preventDefault();
            updatePersonal({ portfolio: normalizeProfileUrl(pasted) });
          }
        }}
        onBlur={() => updatePersonal({ portfolio: normalizeProfileUrl(p.portfolio) })}
        placeholder="aaravmehta.dev"
        error={p.portfolio && !isValidUrl(p.portfolio) ? "Enter a valid URL." : undefined}
      />
      <Input
        label="Coding Profile"
        optional
        value={p.codingProfile}
        onChange={(e) => updatePersonal({ codingProfile: e.target.value })}
        onPaste={(e) => {
          const pasted = e.clipboardData.getData("text");
          if (pasted && /^(https?:\/\/|www\.)/i.test(pasted.trim())) {
            e.preventDefault();
            updatePersonal({ codingProfile: normalizeProfileUrl(pasted) });
          }
        }}
        onBlur={() => updatePersonal({ codingProfile: normalizeProfileUrl(p.codingProfile) })}
        placeholder="leetcode.com/u/aaravmehta"
        error={p.codingProfile && !isValidUrl(p.codingProfile) ? "Enter a valid URL." : undefined}
      />
    </div>
  );
}
