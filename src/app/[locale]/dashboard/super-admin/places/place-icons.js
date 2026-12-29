import { Bike, Briefcase, Building2, Bus, BusFront, Car, CarTaxiFront, Coffee, Dumbbell, Footprints, Fuel, Hospital, House, Landmark, LandPlot, MapPin, MoonStar, Pill, School, ShoppingBag, SquareParking, TrainFront, TramFront, UserRound, Utensils } from 'lucide-react';

/** The same list as PLACE_ICONS on the server. */
export const ICONS = {
	pin: MapPin, home: House, work: Briefcase, company: Building2,
	client: UserRound, gym: Dumbbell, stand: BusFront, station: TrainFront,
	hospital: Hospital, pharmacy: Pill, land: LandPlot, mosque: MoonStar,
	school: School, bank: Landmark, shop: ShoppingBag, food: Utensils,
	cafe: Coffee, fuel: Fuel, parking: SquareParking,
};
export const COLORS = ['blue', 'green', 'orange', 'red', 'purple', 'gray'];
export const MODES = { walk: Footprints, metro: TramFront, microbus: BusFront, bus: Bus, taxi: CarTaxiFront, car: Car, motorbike: Bike, train: TrainFront };
