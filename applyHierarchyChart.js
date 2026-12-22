import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User from './models/User.js';
import Dealer from './models/Dealer.js';

dotenv.config();

async function applyChart() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB Atlas...');

  // 1. Update Main Admin -> PANKAJ KUMAR (MD - Head Office)
  const admin = await User.findOneAndUpdate(
    { email: 'admin@fertilizer.com' },
    { name: 'Pankaj Kumar', designation: 'MD - Head Office', region: 'Head Office' },
    { new: true }
  );
  console.log('MD/Admin:', admin?.name);

  // 2. Update AGM -> Anand Vardhan Pandey (A.G.M. - Head Office)
  const agm = await User.findOneAndUpdate(
    { email: 'agm@fertilizer.com' },
    { name: 'Anand Vardhan Pandey', designation: 'A.G.M. - Head Office', region: 'Head Office', reportingTo: admin?._id || null },
    { new: true }
  );
  console.log('AGM:', agm?.name);

  // 3. Merge Atul Kumar + Atul Srivastava -> Atul Kumar Srivastava
  const atul1 = await User.findOne({ email: 'atul.kumar@pknavratana.com' });
  const atul2 = await User.findOne({ email: 'atul.srivastava@pknavratana.com' });
  let atulMerged = await User.findOne({ email: 'atul.kumar.srivastava@pknavratana.com' });
  if (!atulMerged && (atul1 || atul2)) {
    const base = atul1 || atul2;
    base.name = 'Atul Kumar Srivastava';
    base.email = 'atul.kumar.srivastava@pknavratana.com';
    base.designation = 'Sales Trainee';
    base.region = 'Lucknow';
    await base.save();
    atulMerged = base;
    if (atul1 && atul2 && atul1._id.toString() !== atul2._id.toString()) {
      await Dealer.updateMany({ assignedSalesPerson: atul2._id }, { $set: { assignedSalesPerson: atulMerged._id } });
      await User.deleteOne({ _id: atul2._id });
      console.log('Merged Atul Kumar + Atul Srivastava -> Atul Kumar Srivastava');
    }
  }

  // 4. Promote 5 Region Managers (RMs) under AGM
  const rmDefs = [
    { email: 'man.singh@pknavratana.com', name: 'Man Singh', region: 'Gonda', designation: 'Regional Manager' },
    { email: 'amit.kumar.pandey@pknavratana.com', name: 'Amit Kumar Pandey', region: 'Gorakhpur', designation: 'Regional Manager' },
    { email: 'mani.shankar.pathak@pknavratana.com', name: 'Mani Shankar Pathak', region: 'Lucknow', designation: 'Regional Manager' },
    { email: 'vikash.singh@pknavratana.com', name: 'Vikas Singh', region: 'Varanasi', designation: 'Regional Manager' },
    { email: 'shailendra.narayan.singh@pknavratana.com', name: 'Shailendra Narain Singh', region: 'Uttarakhand', designation: 'Manager & Sales Coord.' },
  ];

  const rmByRegion = {};
  for (const r of rmDefs) {
    const user = await User.findOneAndUpdate(
      { email: r.email },
      { name: r.name, role: 'rm', region: r.region, designation: r.designation, reportingTo: agm._id },
      { new: true }
    );
    if (user) {
      rmByRegion[r.region] = user;
      console.log(`RM [${r.region}]: ${user.name} (${user.email})`);
    }
  }

  // 5. Ensure Vikas Kumar exists for Uttarakhand
  let vikasKumar = await User.findOne({ email: 'vikas.kumar@pknavratana.com' });
  if (!vikasKumar) {
    vikasKumar = await User.create({
      name: 'Vikas Kumar',
      email: 'vikas.kumar@pknavratana.com',
      phone: '9999999999',
      password: 'AgriFlow@2026',
      role: 'sales',
      region: 'Uttarakhand',
      designation: 'Sales Trainee',
      employeeCode: 'SE-UK-01',
      reportingTo: rmByRegion['Uttarakhand']?._id || agm._id,
    });
  }

  // 6. Map every Sales Team member by Region, Designation & reportingTo
  const teamMappings = [
    // AYODHYA REGION (Direct under AGM)
    ['anil.kumar.srivastava@pknavratana.com', 'Anil Kumar Srivastava', 'Ayodhya', 'A.S.M', agm._id],
    ['prahalad.sharma@pknavratana.com', 'Prahlad Sharma', 'Ayodhya', 'A.S.M', agm._id],
    ['uma.shankar.yadav@pknavratana.com', 'Uma Shankar Yadav', 'Ayodhya', 'A.S.M', agm._id],

    // BUNDELKHAND REGION (Direct under AGM)
    ['kamal.shukla@pknavratana.com', 'Kamal Shukal', 'Bundelkhand', 'A.S.M', agm._id],
    ['vinod.kumar@pknavratana.com', 'Vinod Kumar Verma', 'Bundelkhand', 'Sr. Sales Officer', agm._id],
    ['ranjeet.verma@pknavratana.com', 'Ranjeet Kumar', 'Bundelkhand', 'Sr. Sales Officer', agm._id],

    // GONDA REGION (Under Man Singh)
    ['arun.kumar.mishra@pknavratana.com', 'Arun Kumar Mishra', 'Gonda', 'Sr. Sales Officer', rmByRegion['Gonda']._id],
    ['prabhakar.maurya@pknavratana.com', 'Prabhakar Maurya', 'Gonda', 'Sales Officer', rmByRegion['Gonda']._id],
    ['surya.prakash.shukla@pknavratana.com', 'Surya Prakash Shukla', 'Gonda', 'Sales Officer', rmByRegion['Gonda']._id],
    ['mukesh.yadav@pknavratana.com', 'Mukesh Yadav', 'Gonda', 'Sales Officer', rmByRegion['Gonda']._id],
    ['puneet.shukla@pknavratana.com', 'Puneet Kumar Shukla', 'Gonda', 'Sales Officer', rmByRegion['Gonda']._id],
    ['praveen.singh@pknavratana.com', 'Praveen Kumar Singh', 'Gonda', 'Sales Officer', rmByRegion['Gonda']._id],
    ['shubham.pandey@pknavratana.com', 'Shubham Pandey', 'Gonda', 'Sales Trainee', rmByRegion['Gonda']._id],
    ['ambrish.singh@pknavratana.com', 'Ambrish Kumar Singh', 'Gonda', 'Sales Trainee', rmByRegion['Gonda']._id],
    ['vivek.kumar@pknavratana.com', 'Vivek Kumar Tiwari', 'Gonda', 'Sales Trainee', rmByRegion['Gonda']._id],
    ['vijay.verma@pknavratana.com', 'Vijay Verma', 'Gonda', 'Sales Trainee', rmByRegion['Gonda']._id],
    ['kanhaiya.lal.bharti@pknavratana.com', 'Kanhaiya Lal Bharti', 'Gonda', 'Sales Trainee', rmByRegion['Gonda']._id],
    ['brahmjeet.yadav@pknavratana.com', 'Brahmjeet Yadav', 'Gonda', 'A.S.M', rmByRegion['Gonda']._id],

    // GORAKHPUR REGION (Under Amit Kumar Pandey)
    ['rahul.mishra@pknavratana.com', 'Rahul Mishra', 'Gorakhpur', 'Sr. Sales Officer', rmByRegion['Gorakhpur']._id],
    ['anuj.kumar.srivastava@pknavratana.com', 'Anuj Kumar Srivastav', 'Gorakhpur', 'Sr. Sales Officer', rmByRegion['Gorakhpur']._id],
    ['praduman.kushwaha@pknavratana.com', 'Praduman Kushwaha', 'Gorakhpur', 'Sr. Sales Officer', rmByRegion['Gorakhpur']._id],
    ['mahendra.prasad@pknavratana.com', 'Mahendra Prasad', 'Gorakhpur', 'Sales Officer', rmByRegion['Gorakhpur']._id],
    ['amar.nath.yadav@pknavratana.com', 'Amarnath Yadav', 'Gorakhpur', 'Sales Officer', rmByRegion['Gorakhpur']._id],
    ['ajay.kumar.verma@pknavratana.com', 'Ajay Kumar Verma', 'Gorakhpur', 'Sales Officer', rmByRegion['Gorakhpur']._id],

    // LUCKNOW REGION (Under Mani Shankar Pathak)
    ['arvind.kumar.yadav@pknavratana.com', 'Arvind Kumar Yadav', 'Lucknow', 'Sr. Sales Officer', rmByRegion['Lucknow']._id],
    ['rohit.gupta@pknavratana.com', 'Rohit Gupta', 'Lucknow', 'Sales Officer', rmByRegion['Lucknow']._id],
    ['sandeep.kumar@pknavratana.com', 'Sandip Kumar', 'Lucknow', 'Sales Officer', rmByRegion['Lucknow']._id],
    ['akhilesh.pratap.singh@pknavratana.com', 'Akhilesh Pratap', 'Lucknow', 'Sales Officer', rmByRegion['Lucknow']._id],
    ['prakash.rajpoot@pknavratana.com', 'Prakash Rajpoot', 'Lucknow', 'Sales Officer', rmByRegion['Lucknow']._id],
    ['rakesh.kumar.yadav@pknavratana.com', 'Rakesh Kumar Yadav', 'Lucknow', 'Sales Trainee', rmByRegion['Lucknow']._id],
    ['atul.kumar.srivastava@pknavratana.com', 'Atul Kumar Srivastava', 'Lucknow', 'Sales Trainee', rmByRegion['Lucknow']._id],
    ['pawan.gupta@pknavratana.com', 'Pawan Gupta', 'Lucknow', 'Sales Trainee', rmByRegion['Lucknow']._id],
    ['shivam.bajpai@pknavratana.com', 'Shiwam Bajpai', 'Lucknow', 'Sales Trainee', rmByRegion['Lucknow']._id],
    ['diwakar.tiwari@pknavratana.com', 'Divakar Tiwari', 'Lucknow', 'Sales Trainee', rmByRegion['Lucknow']._id],
    ['lavkush.shukla@pknavratana.com', 'Lavkush Shukla', 'Lucknow', 'Sales Trainee', rmByRegion['Lucknow']._id],

    // VARANASI REGION (Under Vikas Singh)
    ['rajesh.prajapati@pknavratana.com', 'Rajesh Kumar Prajapati', 'Varanasi', 'Sr. Sales Officer', rmByRegion['Varanasi']._id],
    ['dhananjay.singh@pknavratana.com', 'Dhananjay Pratap Singh', 'Varanasi', 'Sales Trainee', rmByRegion['Varanasi']._id],
    ['mukesh.kumar.singh@pknavratana.com', 'Mukesh Kumar Singh', 'Varanasi', 'Sales Trainee', rmByRegion['Varanasi']._id],
    ['santosh.kumar.yadav@pknavratana.com', 'Santosh Kumar Yadav', 'Varanasi', 'Sales Trainee', rmByRegion['Varanasi']._id],
    ['surendra.yadav@pknavratana.com', 'Surendra Yadav', 'Varanasi', 'Sales Trainee', rmByRegion['Varanasi']._id],
    ['shashi.kant.shukla@pknavratana.com', 'Shashi Kant Shukla', 'Varanasi', 'Sales Trainee', rmByRegion['Varanasi']._id],
    ['abhajeet@pknavratana.com', 'Abhajeet Singh', 'Varanasi', 'Sales Trainee', rmByRegion['Varanasi']._id],
    ['santlal@pknavratana.com', 'Sant Lal', 'Varanasi', 'A.S.M', rmByRegion['Varanasi']._id],
    ['harikesh.yadav@pknavratana.com', 'Harikesh Kumar', 'Varanasi', 'A.S.M', rmByRegion['Varanasi']._id],

    // UTTARAKHAND REGION (Under Shailendra Narain Singh)
    ['vikas.kumar@pknavratana.com', 'Vikas Kumar', 'Uttarakhand', 'Sales Trainee', rmByRegion['Uttarakhand']._id],
  ];

  let updatedCount = 0;
  for (const [email, name, region, designation, reportingTo] of teamMappings) {
    const res = await User.findOneAndUpdate(
      { email },
      { name, region, designation, reportingTo, role: 'sales' },
      { new: true }
    );
    if (res) updatedCount++;
    else console.warn('Not found:', email);
  }

  console.log(`\nSuccessfully updated ${updatedCount} Sales Team members across all 7 Regions!`);
  process.exit(0);
}

applyChart();
