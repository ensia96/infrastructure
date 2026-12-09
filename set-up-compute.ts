import { INSTANCE_OPTIONS } from "@/config";
import * as oci from "@pulumi/oci";
import { secret } from "@pulumi/pulumi";

type SetUpComputeArgs = {
  compartment: oci.identity.Compartment;
  instanceFirewall: oci.core.NetworkSecurityGroup;
  privateSubnet: oci.core.Subnet;
  volume: oci.core.Volume;
};

export function setUpCompute({
  compartment,
  instanceFirewall,
  privateSubnet,
  volume,
}: SetUpComputeArgs) {
  const instance = new oci.core.Instance(
    "instance",
    {
      agentConfig: INSTANCE_OPTIONS.AGENT_CONFIG,
      availabilityDomain: volume.availabilityDomain,
      compartmentId: compartment.id,
      createVnicDetails: {
        assignPublicIp: "false",
        nsgIds: [instanceFirewall.id],
        subnetId: privateSubnet.id,
      },
      displayName: "instance",
      launchVolumeAttachments: [
        { type: "paravirtualized", volumeId: volume.id },
      ],
      metadata: secret({ user_data: INSTANCE_OPTIONS.JOIN_TAILNET() }),
      shape: INSTANCE_OPTIONS.ARM.SHAPE,
      shapeConfig: { memoryInGbs: 12, ocpus: 2 },
      sourceDetails: INSTANCE_OPTIONS.ARM.SOURCE_DETAILS(compartment.id),
    },
    {
      aliases: [{ name: "main" }],
      deleteBeforeReplace: true,
      ignoreChanges: ["sourceDetails.sourceId"],
    },
  );

  return { instance };
}
