import { describe, expect, it } from "vitest";
import { buildDeleteAccountRequest } from "./account-deletion";
import { SITE_INFO } from "./site-info";

describe("buildDeleteAccountRequest", () => {
  it("uses the username in the subject with the agreed spacing", () => {
    const request = buildDeleteAccountRequest({
      username: "subhan_01",
      email: "pengguna@example.com",
    });

    expect(request.address).toBe(SITE_INFO.contactEmail);
    expect(request.subject).toBe("Permintaan Hapus Akun: subhan_01");
  });

  it("falls back to the email when username is not set", () => {
    const request = buildDeleteAccountRequest({
      username: null,
      email: "pengguna@example.com",
    });

    expect(request.subject).toBe(
      "Permintaan Hapus Akun: pengguna@example.com"
    );
  });

  it("builds an encoded mailto URL and a Gmail compose URL", () => {
    const request = buildDeleteAccountRequest({
      username: "subhan_01",
      email: "pengguna@example.com",
    });

    expect(request.mailto).toBe(
      `mailto:${SITE_INFO.contactEmail}?subject=${encodeURIComponent(request.subject)}&body=${encodeURIComponent(request.body)}`
    );
    expect(request.mailto).not.toContain(" ");
    expect(request.gmailUrl).toBe(
      `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(SITE_INFO.contactEmail)}&su=${encodeURIComponent(request.subject)}&body=${encodeURIComponent(request.body)}`
    );
  });

  it("includes account details in the email body", () => {
    const request = buildDeleteAccountRequest({
      username: "subhan_01",
      email: "pengguna@example.com",
    });

    expect(request.body).toContain("Username: @subhan_01");
    expect(request.body).toContain("Email terdaftar: pengguna@example.com");

    const withoutUsername = buildDeleteAccountRequest({
      username: null,
      email: "pengguna@example.com",
    });

    expect(withoutUsername.body).toContain("Username: (belum diatur)");
    expect(withoutUsername.body).toContain(
      "Email terdaftar: pengguna@example.com"
    );
  });
});
