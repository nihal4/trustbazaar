/* U9-09: the data of the demonstration (people, categories, meetup points, listings, conversations). Joined to seed.js by
 * scripts/demo/seed.sh and run inside the backend container, so it is plain JavaScript with no imports of its own.
 * Everything here is invented: names, e-mail addresses (the reserved .test domain, which cannot receive mail), items and photos. */

// ------------------------------------------------------------------ people
// kyc: verified | unsubmitted (signs in, has not sent documents) | queue (submits documents through the real KYC screen, waits for staff)
//      | rejected (submits, a staff member rejects). area: [lat, lng] of the account's approximate area in Dhaka.
const PEOPLE = [
  { key: 'buyer1', name: 'Rahim Ahmed', role: 'Buyer', phone: '+8801700000001', email: 'buyer@trustbazaar.test', kyc: 'verified', at: [23.7465, 90.376] },
  { key: 'seller1', name: 'Karim Hossain', role: 'Seller (Dhanmondi)', phone: '+8801700000002', email: 'seller@trustbazaar.test', kyc: 'verified', at: [23.7509, 90.3907] },
  { key: 'buyer2', name: 'Nadia Islam', role: 'Second buyer, to outbid the first', phone: '+8801700000003', email: 'buyer2@trustbazaar.test', kyc: 'verified', at: [23.8069, 90.3687] },
  { key: 'seller2', name: 'Fatema Begum', role: 'Second seller (Mirpur)', phone: '+8801700000004', email: 'seller2@trustbazaar.test', kyc: 'verified', at: [23.8133, 90.4243] },
  { key: 'newuser', name: 'Sabbir Rahman', role: 'New user, identity not verified', phone: '+8801700000005', email: 'newuser@trustbazaar.test', kyc: 'unsubmitted', at: [23.7735, 90.4152] },
  { key: 'buyer3', name: 'Tasnim Akter', role: 'Buyer', phone: '+8801700000006', email: 'buyer3@trustbazaar.test', kyc: 'verified', at: [23.8759, 90.3795] },
  { key: 'buyer4', name: 'Imran Chowdhury', role: 'Buyer', phone: '+8801700000007', email: 'buyer4@trustbazaar.test', kyc: 'verified', at: [23.7925, 90.4078] },
  { key: 'buyer5', name: 'Sadia Rahman', role: 'Buyer', phone: '+8801700000008', email: 'buyer5@trustbazaar.test', kyc: 'verified', at: [23.7104, 90.4074] },
  { key: 'buyer6', name: 'Arif Hasan', role: 'Buyer', phone: '+8801700000009', email: 'buyer6@trustbazaar.test', kyc: 'verified', at: [23.7644, 90.3589] },
  { key: 'seller3', name: 'Tanvir Alam', role: 'Seller, Pro Seller subscription', phone: '+8801700000010', email: 'seller3@trustbazaar.test', kyc: 'verified', pro: true, at: [23.7808, 90.4167] },
  { key: 'seller4', name: 'Shirin Sultana', role: 'Seller (fashion and home)', phone: '+8801700000011', email: 'seller4@trustbazaar.test', kyc: 'verified', at: [23.7279, 90.3854] },
  { key: 'seller5', name: 'Mahbub Khan', role: 'Seller (sports and books)', phone: '+8801700000012', email: 'seller5@trustbazaar.test', kyc: 'verified', at: [23.8223, 90.3654] },
  { key: 'seller6', name: 'Rina Das', role: 'Seller (phones)', phone: '+8801700000013', email: 'seller6@trustbazaar.test', kyc: 'verified', at: [23.7596, 90.3892] },
  { key: 'seller7', name: 'Habib Rahman', role: 'Seller (sports and kitchen)', phone: '+8801700000018', email: 'seller7@trustbazaar.test', kyc: 'verified', at: [23.7437, 90.3996] },
  { key: 'seller8', name: 'Nusrat Jahan', role: 'Seller (home and kids)', phone: '+8801700000019', email: 'seller8@trustbazaar.test', kyc: 'verified', at: [23.8103, 90.3657] },
  { key: 'kyc1', name: 'Jahid Hasan', role: 'Waiting in the identity-check queue', phone: '+8801700000014', email: 'kyc1@trustbazaar.test', kyc: 'queue', doc: 'nid', at: [23.7465, 90.376] },
  { key: 'kyc2', name: 'Mim Akter', role: 'Waiting in the identity-check queue', phone: '+8801700000015', email: 'kyc2@trustbazaar.test', kyc: 'queue', doc: 'nid', at: [23.7509, 90.3907] },
  { key: 'kyc3', name: 'Nasir Uddin', role: 'Waiting in the identity-check queue (passport)', phone: '+8801700000016', email: 'kyc3@trustbazaar.test', kyc: 'queue', doc: 'passport', at: [23.8069, 90.3687] },
  { key: 'kyc4', name: 'Lamia Haque', role: 'Identity check refused by staff', phone: '+8801700000017', email: 'kyc4@trustbazaar.test', kyc: 'rejected', doc: 'nid', at: [23.7735, 90.4152] },
];

const STAFF = [
  { key: 'admin', role: 'administrator', name: 'Demo Administrator', email: 'admin@trustbazaar.test' },
  { key: 'operator', role: 'operator', name: 'Demo Operator', email: 'operator@trustbazaar.test' },
  { key: 'operator2', role: 'operator', name: 'Second Demo Operator (the other pair of eyes)', email: 'operator2@trustbazaar.test' },
];

const CATEGORIES = [
  ['mobile-phones', 'Mobile phones', 'মোবাইল ফোন'],
  ['laptops-computers', 'Laptops and computers', 'ল্যাপটপ ও কম্পিউটার'],
  ['electronics', 'Electronics', 'ইলেকট্রনিক্স'],
  ['fashion', 'Fashion', 'ফ্যাশন'],
  ['home-furniture', 'Home and furniture', 'ঘর ও আসবাব'],
  ['books', 'Books', 'বই'],
  ['sports', 'Sports and fitness', 'খেলাধুলা ও ফিটনেস'],
  ['cameras', 'Cameras and photography', 'ক্যামেরা ও ফটোগ্রাফি'],
  ['kitchen', 'Kitchen and appliances', 'রান্নাঘর ও যন্ত্রপাতি'],
  ['kids', 'Kids and baby', 'শিশুদের জিনিস'],
];

const POINTS = [
  ['police_station', 'Dhanmondi Police Station', 'ধানমন্ডি থানা', 23.7465, 90.376, 'Front gate, next to the duty desk'],
  ['shopping_mall', 'Bashundhara City Shopping Complex', 'বসুন্ধরা সিটি শপিং কমপ্লেক্স', 23.7509, 90.3907, 'Main entrance, ground floor information desk'],
  ['shopping_mall', 'Jamuna Future Park', 'যমুনা ফিউচার পার্ক', 23.8133, 90.4243, 'Gate 1, beside the security post'],
  ['police_station', 'Mirpur Model Police Station', 'মিরপুর মডেল থানা', 23.8069, 90.3687, "Visitors' area by the front gate"],
  ['bank_branch', 'Sonali Bank, Uttara branch', 'সোনালী ব্যাংক, উত্তরা শাখা', 23.8759, 90.3795, 'Inside the guarded entrance, during banking hours'],
  ['shopping_mall', 'Police Plaza Concord, Gulshan', 'পুলিশ প্লাজা কনকর্ড, গুলশান', 23.7735, 90.4152, 'Ground floor food court entrance'],
  ['shopping_mall', 'Mouchak Market, Malibagh', 'মৌচাক মার্কেট, মালিবাগ', 23.7497, 90.4128, 'Beside the main entrance, under the clock'],
  ['bank_branch', 'Islami Bank, Motijheel branch', 'ইসলামী ব্যাংক, মতিঝিল শাখা', 23.7334, 90.4172, 'Ground floor lobby, during banking hours'],
];

// ------------------------------------------------------------------ listings
// [seller, category, format, title, price in taka (the start price of an auction), condition, shape, [colour a, colour b], description, options]
// options: soon (auction ends in about nine minutes), ended (auction closed 30 minutes ago), long (auction runs 7 days, the rest 72 hours)
// A fixed-price item has weight and size classes and fulfilment 'pickup_or_courier' unless options say otherwise.
const WEIGHT = { phone: ['up_to_1kg', 'small'], laptop: ['up_to_2kg', 'medium'], headphones: ['up_to_1kg', 'small'], books: ['up_to_5kg', 'medium'], table: ['over_10kg', 'oversize'],
  cloth: ['up_to_1kg', 'small'], bicycle: ['over_10kg', 'oversize'], tv: ['up_to_10kg', 'large'], camera: ['up_to_2kg', 'medium'], speaker: ['up_to_1kg', 'small'],
  watch: ['up_to_1kg', 'small'], shoes: ['up_to_2kg', 'medium'], bag: ['up_to_2kg', 'medium'], chair: ['up_to_10kg', 'large'], blender: ['up_to_5kg', 'medium'], ball: ['up_to_2kg', 'medium'] };
const L = (seller, cat, format, title, price, cond, shape, colors, desc, opts = {}) => ({ seller, cat, format, title, price, cond, shape, color: colors, desc, ...opts });
const LISTINGS = [
  // phones
  L('seller1', 'mobile-phones', 'fixed_price', 'Google Pixel 7, 128 GB, Snow', 35000, 'used', 'phone', ['#e9e6df', '#9aa7b8'], 'Used for one year, always in a case. Battery health 91%. Comes with the original box and charger. No scratches on the screen.'),
  L('seller1', 'mobile-phones', 'auction', 'Samsung Galaxy S21, 256 GB, Phantom Grey', 20000, 'used', 'phone', ['#4b4f58', '#8d93a3'], 'The screen has no scratches. There is a small mark on the back corner, shown in the second photo. Unlocked, works with every operator.', { noDefects: false }),
  L('seller2', 'mobile-phones', 'auction', 'iPhone 11, 64 GB, Black', 25000, 'used', 'phone', ['#1d1f23', '#4a5568'], 'Battery health 84%. Face ID works. Small scratches on the frame only. Sold with a new cover.'),
  L('seller2', 'mobile-phones', 'fixed_price', 'Xiaomi Redmi Note 12, 128 GB, Blue', 15500, 'used', 'phone', ['#2f5aa8', '#9ec1f2'], 'Eight months old, with a screen protector and a case. Battery lasts a full day. Box and charger included.'),
  L('seller2', 'mobile-phones', 'fixed_price', 'OnePlus Nord CE 3, 128 GB, Grey', 21000, 'used', 'phone', ['#5d6470', '#b6bcc8'], 'Six months old, always in a case. Fast charger and box included. Battery health 94%.'),
  L('seller6', 'mobile-phones', 'fixed_price', 'Samsung Galaxy A54, 128 GB, Awesome Violet', 29500, 'like_new', 'phone', ['#8a6bbf', '#d9c8f2'], 'Three months old, bought with a warranty card (valid for nine more months). Box, charger and a clear case included.'),
  L('seller6', 'mobile-phones', 'auction', 'iPhone 12, 128 GB, Blue', 38000, 'used', 'phone', ['#3a6ea5', '#a9c8e8'], 'Battery health 87%. Never repaired. Face ID and both cameras work. Comes with a cable and a case.', { soon: true }),
  L('seller6', 'mobile-phones', 'fixed_price', 'Realme C55, 64 GB, Sunshower', 12500, 'used', 'phone', ['#d9a441', '#f3d98b'], 'Good starter phone, a year old. The back has light scratches. Charger included.'),
  L('seller3', 'mobile-phones', 'fixed_price', 'Vivo V27, 256 GB, Magic Blue', 31000, 'like_new', 'phone', ['#2c5e8f', '#8fb7de'], 'Used for two months. The colour changes in the light. Full box with the fast charger.'),
  L('seller3', 'mobile-phones', 'auction', 'Samsung Galaxy Note 20 Ultra, 256 GB', 45000, 'used', 'phone', ['#6b4a3a', '#c8a58f'], 'Works perfectly with the S Pen. A faint line on the screen edge, shown in photo two. Unlocked.', { noDefects: false, ended: true }),
  L('seller5', 'mobile-phones', 'fixed_price', 'Nokia 105 keypad phone, dual SIM', 1500, 'like_new', 'phone', ['#2b2f36', '#6a707c'], 'A simple phone for a parent or a spare line. Two SIM slots, battery lasts a week.'),
  // laptops and computers
  L('seller1', 'laptops-computers', 'fixed_price', 'Lenovo ThinkPad T480, Core i5, 16 GB RAM, 512 GB SSD', 42000, 'used', 'laptop', ['#2b2f36', '#4a90d9'], 'Office laptop in good condition. New battery fitted three months ago. Windows 11 installed. Charger included.'),
  L('seller2', 'laptops-computers', 'fixed_price', 'Dell 24 inch monitor, Full HD, HDMI', 9500, 'used', 'tv', ['#20242b', '#6b7280'], 'Bought for a home office and used lightly. No dead pixels. HDMI cable and stand included.'),
  L('seller2', 'laptops-computers', 'fixed_price', 'HP Pavilion 15 laptop, Ryzen 5, 8 GB, 512 GB SSD', 52000, 'used', 'laptop', ['#5f6b7a', '#9db4cc'], 'A year old. Battery gives about five hours. No dents. Original charger included.'),
  L('seller3', 'laptops-computers', 'fixed_price', 'Apple MacBook Air M1, 8 GB, 256 GB, Space Grey', 92000, 'used', 'laptop', ['#8c9199', '#c9ced6'], 'Battery cycle count 180. No scratches, always in a sleeve. Charger and box included.'),
  L('seller3', 'laptops-computers', 'auction', 'ASUS TUF Gaming F15, i7, RTX 3050, 16 GB', 78000, 'used', 'laptop', ['#2a2d34', '#d46b1f'], 'Gaming laptop, one owner. Runs cool, new thermal paste last month. Original charger and a cooling pad.', { long: true }),
  L('seller1', 'laptops-computers', 'fixed_price', 'Logitech MX Master 3 wireless mouse', 6500, 'used', 'speaker', ['#2b2f36', '#8d93a3'], 'Used for a year, all buttons work, receiver and cable included.'),
  L('seller5', 'laptops-computers', 'fixed_price', 'Mechanical keyboard, blue switches, full size', 3800, 'used', 'laptop', ['#3b4252', '#88c0d0'], 'Loud and clicky, backlight works in all colours. Two keycaps replaced.'),
  L('seller3', 'laptops-computers', 'fixed_price', 'Samsung T7 portable SSD, 1 TB', 9800, 'like_new', 'speaker', ['#3a4a6b', '#9fb4d8'], 'Bought last month, 40 GB used. Cable and the original box. Fast and silent.'),
  // electronics
  L('seller1', 'electronics', 'auction', 'Sony WH-1000XM4 noise-cancelling headphones', 12000, 'like_new', 'headphones', ['#1c1f26', '#5b6475'], 'Bought last year, used only a few times. Comes with the carrying case, cable and the original box.', { soon: true }),
  L('seller2', 'electronics', 'fixed_price', 'Walton 32 inch LED TV with remote', 11000, 'used', 'tv', ['#20242b', '#4a90d9'], 'Works perfectly, moving house so selling. Comes with the wall mount and the remote control.'),
  L('seller2', 'electronics', 'fixed_price', 'JBL Flip 5 Bluetooth speaker, waterproof', 7500, 'used', 'speaker', ['#2b6a7a', '#8fd0dc'], 'Loud and clear sound, battery holds about ten hours. Small mark on the fabric. Cable included.'),
  L('seller7', 'electronics', 'fixed_price', 'Bose SoundLink Flex speaker, black', 9800, 'like_new', 'speaker', ['#1c1f26', '#6b7280'], 'Barely used, comes with the cable and the box. Waterproof and loud.'),
  L('seller3', 'electronics', 'fixed_price', 'Apple AirPods Pro 2nd generation', 21500, 'like_new', 'headphones', ['#f2f2f2', '#b9bec7'], 'Four months old with the charging case and all three tip sizes. Battery still lasts the full time.'),
  L('seller3', 'electronics', 'fixed_price', 'Xiaomi Smart Band 8', 3200, 'like_new', 'watch', ['#222831', '#e8a33d'], 'Two straps (black and orange), charger included. Tracks sleep and steps accurately.'),
  L('seller5', 'electronics', 'fixed_price', 'Anker PowerCore 20000 mAh power bank', 3600, 'used', 'speaker', ['#1f2328', '#4aa3df'], 'Charges a phone four times. Two USB ports. A scratch on the side only.'),
  L('seller3', 'electronics', 'auction', 'Sony PlayStation 4 Slim, 500 GB, two controllers', 28000, 'used', 'tv', ['#14171c', '#2b6cb0'], 'Works perfectly, with two controllers and the power and HDMI cables. Five discs included.'),
  L('seller7', 'electronics', 'fixed_price', 'Philips LED desk lamp, adjustable', 1800, 'like_new', 'speaker', ['#e8e0cc', '#a0a8b8'], 'Three brightness levels, bought last year. No flicker. Box included.'),
  // cameras
  L('seller1', 'cameras', 'fixed_price', 'Canon EOS 1500D camera with 18-55 mm lens', 28000, 'used', 'camera', ['#2b2f36', '#8d93a3'], 'About 6,000 shots. Comes with the lens, battery, charger and a bag. Works perfectly; a small scuff on the grip.'),
  L('seller1', 'cameras', 'fixed_price', 'Sony Alpha a6000 camera with 16-50 mm lens', 46000, 'used', 'camera', ['#1f2328', '#b0b6c2'], 'About 9,000 shots. Two batteries, a charger and a bag. Works perfectly.'),
  L('seller3', 'cameras', 'fixed_price', 'GoPro Hero 9 Black with two batteries', 24500, 'used', 'camera', ['#1c1f26', '#4aa3df'], 'Used on two trips. Waterproof case, two batteries and a mount kit included.'),
  L('seller3', 'cameras', 'auction', 'Nikon D5600 body with 35 mm lens', 42000, 'used', 'camera', ['#252932', '#9097a6'], 'Tilting touch screen, 11,000 shots. Charger, strap and the 35 mm f/1.8 lens.', { long: true }),
  L('seller5', 'cameras', 'fixed_price', 'Manfrotto tripod, 160 cm, with ball head', 3800, 'used', 'camera', ['#2b2f36', '#d46b1f'], 'Sturdy, a year old. Quick-release plate and the carry bag included.'),
  // fashion
  L('seller2', 'fashion', 'fixed_price', 'Jamdani saree, red and gold, unused', 8500, 'new', 'cloth', ['#b3262e', '#e2b04a'], 'Bought as a gift and never worn. Still in its cover. Handwoven; comes with a matching blouse piece.'),
  L('seller4', 'fashion', 'fixed_price', 'Banarasi silk saree, deep green', 12500, 'like_new', 'cloth', ['#1f6b4a', '#d9b45a'], 'Worn once at a wedding and dry-cleaned. Heavy gold border, blouse piece included.'),
  L('seller4', 'fashion', 'fixed_price', "Men's panjabi, cotton, size L, off-white", 1800, 'new', 'cloth', ['#efe9da', '#8a8f9a'], 'New, with the shop tag. Machine washable. Size L (chest 42 inches).'),
  L('seller4', 'fashion', 'fixed_price', 'Leather handbag, tan, medium', 4200, 'used', 'bag', ['#9a6a3e', '#d2a679'], 'Real leather, two compartments and a zip pocket. A small mark inside only.'),
  L('seller4', 'fashion', 'fixed_price', 'Nike Air Max 270, size 42, white', 9200, 'used', 'shoes', ['#f2f2f2', '#d4503c'], 'Worn about ten times. Clean soles, original laces and the box.'),
  L('seller4', 'fashion', 'fixed_price', 'Fossil analogue watch, brown leather strap', 6800, 'used', 'watch', ['#6b4a3a', '#d9c8a8'], 'Runs accurately, a new battery was fitted in September. Small scratch on the glass.'),
  L('seller8', 'fashion', 'auction', 'Hand-embroidered nakshi kantha, queen size', 2500, 'new', 'cloth', ['#b34a5a', '#f0d27a'], 'Made by a women cooperative in Jamalpur. Soft, three layers, never used.', { long: true }),
  L('seller8', 'fashion', 'fixed_price', 'Ray-Ban Wayfarer sunglasses', 7800, 'like_new', 'watch', ['#14171c', '#8d93a3'], 'Worn a few times, in the original case with the cloth. No scratches on the lenses.'),
  // home and furniture
  L('seller2', 'home-furniture', 'fixed_price', 'Wooden study table with drawer', 6500, 'used', 'table', ['#8a5a36', '#c9a273'], 'Solid wood, sturdy. One drawer with a lock. A few marks on the top. You must collect it yourself.', { ful: 'pickup_only' }),
  L('seller4', 'home-furniture', 'fixed_price', 'Office chair, ergonomic, mesh back', 7200, 'used', 'chair', ['#2b2f36', '#6b7280'], 'Adjustable height and arms, a year old. Wheels run smoothly.'),
  L('seller4', 'home-furniture', 'fixed_price', 'Two-seater sofa, grey fabric', 14500, 'used', 'chair', ['#7a8088', '#b9bec7'], 'Comfortable and clean, no stains. Collect from Dhanmondi.', { ful: 'pickup_only' }),
  L('seller8', 'home-furniture', 'auction', 'Teak bookshelf, five shelves', 9000, 'used', 'table', ['#7a4a2a', '#c2955f'], 'Solid teak, 180 cm high. Sturdy, a few scratches on the side.', { ful: 'pickup_only', soon: true }),
  L('seller5', 'home-furniture', 'fixed_price', 'Standing fan, 18 inch, three speeds', 2600, 'used', 'speaker', ['#e8e0cc', '#8d93a3'], 'Quiet motor, oscillates. Works perfectly.'),
  // kitchen
  L('seller4', 'kitchen', 'fixed_price', 'Philips air fryer, 4.1 litre', 8800, 'like_new', 'blender', ['#1c1f26', '#b9bec7'], 'Used a handful of times. The basket and tray are clean. Recipe book included.'),
  L('seller4', 'kitchen', 'fixed_price', 'Walton blender with two jars', 2400, 'used', 'blender', ['#d9d4c7', '#6b7280'], 'Strong motor, both jars intact. Used for a year.'),
  L('seller7', 'kitchen', 'fixed_price', 'Rice cooker, 1.8 litre, with steamer', 2200, 'used', 'blender', ['#e8e0cc', '#a0a8b8'], 'Works perfectly. The inner pot has no scratches.'),
  L('seller8', 'kitchen', 'auction', 'Mini fridge, 90 litre', 14000, 'used', 'tv', ['#d9dde3', '#8d93a3'], 'Cools well, quiet. Moving abroad, so selling. You must collect it yourself.', { ful: 'pickup_only' }),
  // books
  L('seller1', 'books', 'fixed_price', 'HSC Physics and Chemistry book set (6 books)', 1200, 'used', 'books', ['#2f5aa8', '#d9a441'], 'Complete set for HSC science, some pencil notes inside. Good for revision. Collect from Dhanmondi or get it by courier.'),
  L('seller1', 'books', 'fixed_price', 'Bangla literature collection, 12 novels', 2400, 'used', 'books', ['#8a3a3a', '#d9c8a8'], 'Twelve well-kept novels by well-known Bangla authors. Covers are intact; a few have names written inside.'),
  L('seller5', 'books', 'fixed_price', 'IELTS preparation set: Cambridge 12 to 17', 2800, 'used', 'books', ['#2b6a7a', '#e8e0cc'], 'Six books with the answer keys. Writing sections are unmarked. CDs included.'),
  L('seller5', 'books', 'fixed_price', 'Introduction to Algorithms (CLRS), 4th edition', 4500, 'like_new', 'books', ['#1c1f26', '#d46b1f'], 'Hardcover, bought last year. No highlighting. A university favourite.'),
  L('seller5', 'books', 'fixed_price', 'Children story books in Bangla, set of 20', 1600, 'used', 'books', ['#d9a441', '#2f5aa8'], 'Colourful picture books for ages 4 to 8. Clean pages, a few worn corners.'),
  // sports
  L('seller2', 'sports', 'auction', 'Mountain bicycle, 26 inch, 21 gears', 9000, 'used', 'bicycle', ['#2b6a4a', '#1c1f26'], 'Ridden on weekends. Gears shift smoothly, new brake pads. You must collect it yourself.', { ful: 'pickup_only' }),
  L('seller5', 'sports', 'fixed_price', 'Yonex badminton racket, with cover', 3400, 'used', 'ball', ['#b3262e', '#1c1f26'], 'Strung six months ago. Good grip, no frame damage.'),
  L('seller7', 'sports', 'fixed_price', 'Adjustable dumbbell set, 20 kg', 4800, 'used', 'ball', ['#2b2f36', '#8d93a3'], 'Two handles, eight plates and the collars. Lightly used.'),
  L('seller7', 'sports', 'fixed_price', 'Cricket bat, English willow, size 5', 6200, 'used', 'ball', ['#c9a273', '#6b4a3a'], 'Knocked in and oiled, played one season. A few marks on the face, no cracks.'),
  L('seller7', 'sports', 'fixed_price', 'Yoga mat with carry strap, 8 mm', 900, 'like_new', 'ball', ['#6b4aa8', '#c8b4e8'], 'Non-slip, used a few times. Clean.'),
  // kids
  L('seller4', 'kids', 'fixed_price', 'Baby stroller, foldable, with rain cover', 6500, 'used', 'chair', ['#4a6ea5', '#b9c8e0'], 'Folds with one hand, clean fabric. Used for one child.'),
  L('seller8', 'kids', 'fixed_price', 'Lego City fire station set (new, sealed)', 5200, 'new', 'ball', ['#d4503c', '#e8c84a'], 'Sealed box, a gift that came twice. 509 pieces.'),
  L('seller8', 'kids', 'fixed_price', "Children's school bag, waterproof", 1100, 'new', 'bag', ['#2f5aa8', '#e8a33d'], 'New with tags. Two compartments, padded straps.'),
];

// ------------------------------------------------------------------ conversations (opening question, reply, follow-up)
const CHATS = [
  ['buyer1', 'Google Pixel 7', ['Hi, is the Pixel 7 still available? Is the battery still good?', 'Yes, it is available. Battery health is 91%, I can show you at the meetup.', 'Great. Can we meet at Dhanmondi Police Station on Saturday afternoon?']],
  ['buyer2', 'Dell 24 inch', ['Assalamu alaikum, does the monitor have any dead pixels? Can I see it before paying?', 'Walaikum assalam. No dead pixels at all. Yes, we can meet at Mirpur Model Police Station.']],
  ['buyer3', 'Apple MacBook Air', ['Is the battery cycle count really 180? Can you send a screenshot of the system report?', 'Yes, I can send it at the meetup, it is 183 now. The battery health shows 96%.', 'Thank you. Would you take 88,000?', 'Sorry, 90,000 is the lowest I can go.']],
  ['buyer4', 'Canon EOS 1500D', ['Does the camera come with a memory card?', 'No card, sorry, but the battery, charger and bag are included.']],
  ['buyer5', 'Banarasi silk saree', ['Is the green close to the photo? Is there any stain near the border?', 'The photo is close, a little deeper in daylight. There are no stains, it was dry-cleaned after the wedding.']],
  ['buyer6', 'Yonex badminton racket', ['Which string is it and what tension?', 'BG65 at 24 lbs, strung six months ago.', 'Perfect, I will order it today.']],
  ['buyer1', 'Samsung Galaxy A54', ['Is the warranty card in your name? Can it be transferred?', 'It is in my name but the warranty follows the phone, the shop only needs the card and the box.']],
  ['buyer3', 'Office chair', ['Does the chair tilt back? How tall is the person it fits best?', 'It tilts and locks. It fits people between 160 and 185 cm well.']],
  ['buyer2', 'Philips air fryer', ['Can you deliver to Uttara by courier? What would it cost?', 'Yes, choose courier when you order and the price is shown before you pay.']],
  ['buyer4', 'Sony WH-1000XM4', ['Do the ear pads show any wear? Are the touch controls working?', 'The pads are clean and the touch controls work. I never used it outside the house.']],
];
