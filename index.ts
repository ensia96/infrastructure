import { PROJECT } from "@/config";
import { setUpCompute } from "@/set-up-compute";
import { setUpFoundation } from "@/set-up-foundation";
import { setUpNetwork } from "@/set-up-network";
import { setUpPrivateAccess } from "@/set-up-private-access";
import { setUpPublicIngress } from "@/set-up-public-ingress";
import { setUpStorage } from "@/set-up-storage";
import * as oci from "@pulumi/oci";

const foundation = setUpFoundation();

const network = setUpNetwork({ compartment: foundation.compartment });
const storage = setUpStorage({ compartment: foundation.compartment });

const compute = setUpCompute({
  compartment: foundation.compartment,
  mainNetworkSecurityGroup: network.mainNetworkSecurityGroup,
  privateSubnet: network.privateSubnet,
  volume: storage.volume,
});
setUpPrivateAccess({ privateSubnet: network.privateSubnet });

setUpPublicIngress({
  compartment: foundation.compartment,
  mainInstance: compute.mainInstance,
  mainNetworkSecurityGroup: network.mainNetworkSecurityGroup,
  publicIp: network.publicIp,
  publicSubnet: network.publicSubnet,
  vcn: network.vcn,
});

export const runCommandPluginStatus =
  oci.computeinstanceagent.getInstanceAgentPluginOutput({
    compartmentId: foundation.compartment.id,
    instanceagentId: oci.core
      .getInstancesOutput({
        compartmentId: foundation.compartment.id,
        displayName: `${PROJECT}-instance-main`,
        state: "RUNNING",
      })
      .instances.apply((instances) => {
        if (instances.length !== 1)
          throw new Error("Expected exactly one running Coolify VM");
        return instances[0].id;
      }),
    pluginName: "Compute Instance Run Command",
  }).status;
