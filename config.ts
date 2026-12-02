import { env } from "@/lib";
import * as oci from "@pulumi/oci";
import { Input } from "@pulumi/pulumi";

export const DOMAIN_NAME = "mangocraft.work";
export const EMAIL = env("EMAIL");
export const INSTANCE_OPTIONS = {
  AGENT_CONFIG: {
    pluginsConfigs: [
      { desiredState: "DISABLED", name: "Compute Instance Monitoring" },
      { desiredState: "ENABLED", name: "Compute Instance Run Command" },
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
          .images.apply(([image]) => {
            if (!image)
              throw new Error("No compatible Ubuntu ARM64 image available");
            return image.id;
          }),
        sourceType: "image",
      };
    },
  },
};
export const PROJECT = "platform";
export const TAILSCALE_TAG = "tag:main";
export const TENANCY_OCID = env("OCI_TENANCY_OCID");
