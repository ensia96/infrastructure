import { env } from "@/lib";
import * as oci from "@pulumi/oci";
import { Input } from "@pulumi/pulumi";

export const DOMAIN_NAME = "mangocraft.work";
export const EMAIL = env("EMAIL");
export const INSTANCE_OPTIONS = {
  AGENT_CONFIG: {
    pluginsConfigs: [
      { desiredState: "DISABLED", name: "Compute Instance Monitoring" },
      { desiredState: "DISABLED", name: "Compute Instance Run Command" },
      { desiredState: "DISABLED", name: "Vulnerability Scanning" },
    ],
  },
  ARM: {
    SHAPE: "VM.Standard.A1.Flex",
    SOURCE_DETAILS(compartmentId: Input<string>) {
      return {
        sourceId: oci.core
          .getImagesOutput({
            compartmentId,
            filters: [
              {
                name: "display_name",
                regex: true,
                values: [
                  "^Canonical-Ubuntu-([0-9][02468])\\.04-aarch64-[0-9.-]+$",
                ],
              },
            ],
            shape: INSTANCE_OPTIONS.ARM.SHAPE,
            sortBy: "DISPLAYNAME",
            sortOrder: "DESC",
            state: "AVAILABLE",
          })
          .images.apply(([image]) => image.id),
        sourceType: "image",
      };
    },
  },
  JOIN_TAILNET() {
    return Buffer.from(
      `#!/bin/bash
set -eo pipefail
curl -fsSL https://tailscale.com/install.sh | sh
systemctl enable --now tailscaled
tailscale up --ssh --advertise-tags='${TAILSCALE_TAG}' --auth-key='${env("TAILSCALE_OAUTH_CLIENT_SECRET")}' 2>/dev/null`,
      "utf8",
    ).toString("base64");
  },
};
export const MANAGER_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAzpWpZIzB7x4q9M3LK41a
KekI1RdAeczzmAo6e3tMlMu5iU6ZmmeRoZKpvR1BZc0FFaYBvUKmWH5kjr7dAzdq
1bEXoUGrBBa+Dk5bqYMKVizLQKedZddbLCnG1sFxCT7dJm6bqVrQVMarV+maiN2Q
GbC754oFR7YIhVDj9lkM2cx6fpT/SjehSbK4coxyzk09QG/37cbrVtGFsU7KQ0yY
gtGbfEPI4HW1pa2cV1MEz8yoawl7ZHKvD8nx/eHr64TrI1awBgD5Du3lO+dUl/wB
zO0GvQxjJNmakT6viOhDHfdlLhjMu1GbJrI0lxAJibNn0/nPCH2fXYCRW+1b5xcW
DQIDAQAB
-----END PUBLIC KEY-----`;
export const TAILSCALE_TAG = "tag:instance";
export const TENANCY_OCID = env("OCI_TENANCY_OCID");
