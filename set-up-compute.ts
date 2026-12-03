import { INSTANCE_OPTIONS, PROJECT } from "@/config";
import * as oci from "@pulumi/oci";
import { secret } from "@pulumi/pulumi";

type SetUpComputeArgs = {
  compartment: oci.identity.Compartment;
  mainNetworkSecurityGroup: oci.core.NetworkSecurityGroup;
  privateSubnet: oci.core.Subnet;
  volume: oci.core.Volume;
};

export function setUpCompute({
  compartment,
  mainNetworkSecurityGroup,
  privateSubnet,
  volume,
}: SetUpComputeArgs) {
  const mainInstance = new oci.core.Instance(
    "main",
    {
      agentConfig: INSTANCE_OPTIONS.AGENT_CONFIG,
      availabilityDomain: volume.availabilityDomain,
      compartmentId: compartment.id,
      createVnicDetails: {
        assignPublicIp: "false",
        nsgIds: [mainNetworkSecurityGroup.id],
        subnetId: privateSubnet.id,
      },
      displayName: `${PROJECT}-instance-main`,
      launchVolumeAttachments: [
        { type: "paravirtualized", volumeId: volume.id },
      ],
      metadata: secret({ user_data: INSTANCE_OPTIONS.JOIN_TAILNET() }),
      shape: INSTANCE_OPTIONS.ARM.SHAPE,
      shapeConfig: { memoryInGbs: 12, ocpus: 2 },
      sourceDetails: INSTANCE_OPTIONS.ARM.SOURCE_DETAILS(compartment.id),
    },
    { deleteBeforeReplace: true, replaceOnChanges: ["sourceDetails.sourceId"] },
  );

  return { mainInstance };
}
