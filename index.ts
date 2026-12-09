import { setUpCompute } from "@/set-up-compute";
import { setUpFoundation } from "@/set-up-foundation";
import { setUpNetwork } from "@/set-up-network";
import { setUpPublicIngress } from "@/set-up-public-ingress";
import { setUpStorage } from "@/set-up-storage";

const foundation = setUpFoundation();

const network = setUpNetwork({ compartment: foundation.compartment });
const storage = setUpStorage({ compartment: foundation.compartment });

const compute = setUpCompute({
  compartment: foundation.compartment,
  instanceFirewall: network.instanceFirewall,
  privateSubnet: network.privateSubnet,
  volume: storage.volume,
});

setUpPublicIngress({
  compartment: foundation.compartment,
  instance: compute.instance,
  instanceFirewall: network.instanceFirewall,
  publicIp: network.publicIp,
  publicSubnet: network.publicSubnet,
  vcn: network.vcn,
});

export const managerUserId = foundation.manager.id;
