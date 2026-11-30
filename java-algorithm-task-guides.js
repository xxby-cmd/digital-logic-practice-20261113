// Public Java interfaces and worked solutions. No private cases or driver code.
export const javaAlgorithmTypes={
  sortRecord:'final class SortRecord { final int key, identity; SortRecord(int k,int i){ key=k; identity=i; } }'
};
const intro=n=>`P4-structures-1-D-${String(n).padStart(3,'0')}`;
const sort=n=>`P4-structures-10-D-${String(n).padStart(3,'0')}`;
const record='系统已定义 '+javaAlgorithmTypes.sortRecord+'，不必再次定义。排序时只比较 key，identity 随这条记录一起移动，可以是任意 int，也可以重复，不用来给相同关键字另排顺序。可以移动引用，也可以创建字段值相同的新记录。\n';
const prefix='\n数组下标从 0 开始。只处理题目指定的项，数组实际长度可能更大，其余项不动。输入中参与排序的记录均非 null。若题目给了 out 或 work，其元素调用前可为 null 或任意记录。各数组均非 null，且容量足够。';
const stable='结果按 key 从小到大排列，关键字相同的记录保持原先次序，两个字段都要保留。';
const wrap=methods=>'public class Solution {\n'+methods+'\n}';
const definitions=[
  [intro(1),'iterativeSum','public static long iterativeSum(int n)',
    '用循环计算 1+2+…+n，返回 long 类型的结果。0≤n≤100000，n=0 时返回 0，不用递归。在注释中写出所用方法一共累加几次，并分析时间和辅助空间复杂度。更新循环变量的次数不算作累加。',
    '    public static long iterativeSum(int n) { long sum=0; for(int i=1;i<=n;i++) sum+=i; return sum; }\n    // 此写法累加n次；从首项初始化再累加2..n的合法写法，在n>0时为n-1次。时间Theta(n)，辅助空间Theta(1)。',true],
  [intro(2),'minMax','public static int[] minMax(int[] a,int n)',
    '对整数数组a的前n项求最小值和最大值，1≤n≤1024，元素可为任意int。返回长度恰为2的数组，依次为[min,max]；不修改a，包括逻辑前缀以外的存储。a.length≥n，可由实际元素初始化，不得用0、9999等固定数据哨兵假定值域。分析最坏时间与辅助空间。',
    '    public static int[] minMax(int[] a,int n) { int lo=a[0],hi=a[0]; for(int i=1;i<n;i++){ if(a[i]<lo)lo=a[i]; if(a[i]>hi)hi=a[i]; } return new int[]{lo,hi}; }\n    // 首元素初始化也适用于单元素、全负数和int两端。最坏Theta(n)时间，除返回数组外Theta(1)辅助空间。',true],
  [intro(3),'countParity','public static int[] countParity(int[] a,int n)',
    '统计数组 a 前 n 项中奇数和偶数各有几个，返回只含两个元素的数组［奇数个数，偶数个数］。0≤n≤1024，元素可以是任意 int，负数也按奇偶分类，0 是偶数。n>0 时 a 不为 null 且至少有 n 项。n=0 时 a 可以为 null，也可以不是，不读其中元素，直接返回 [0,0]。不修改 a。',
    '    public static int[] countParity(int[] a,int n) { int odd=0; for(int i=0;i<n;i++) if(a[i]%2!=0) odd++; return new int[]{odd,n-odd}; }',false],
  [intro(4),'validIndex','public static int validIndex(int n,int i)',
    '只根据数组长度 n 和下标 i 判断能否访问该下标。两个参数都可以是任意 int。若 n≥0 且 0≤i<n 返回 1，否则返回 0。方法没有数组参数，不读取任何数组。',
    '    public static int validIndex(int n,int i) { return n>=0 && i>=0 && i<n ? 1 : 0; }',false],
  [sort(1),'stableInsertion','public static void stableInsertion(SortRecord[] a,int n)',
    '用稳定的直接插入排序处理 a 的前 n 项，不使用专用监视哨。0≤n≤256，key 可以是任意 int，空数组不操作。\n'+record+stable+'不另开随 n 增长的记录数组。设严格逆序对数为 I，要求 O(n+I) 时间和 O(1) 额外记录空间。'+prefix,
    '    public static void stableInsertion(SortRecord[] a,int n) { for(int i=1;i<n;i++){ SortRecord x=a[i]; int j=i; while(j>0 && a[j-1].key>x.key){ a[j]=a[j-1]; j--; } a[j]=x; } }',false],
  [sort(2),'binaryInsertion','public static void binaryInsertion(SortRecord[] a,int n)',
    '用折半查找确定插入位置，再移动记录，对 a 的前 n 项做稳定插入排序。0≤n≤256，key 可以是任意 int，空数组不操作。\n'+record+stable+'定位每项用 O(log(n+1)) 次比较，最坏共移动 O(n²) 次，额外记录空间为 O(1)。在代码注释中说明碰到相同关键字时插到哪里，以及逐项右移记录时应按什么方向移动、为什么。'+prefix,
    '    public static void binaryInsertion(SortRecord[] a,int n) { for(int i=1;i<n;i++){ SortRecord x=a[i]; int lo=0,hi=i; while(lo<hi){ int mid=lo+(hi-lo)/2; if(a[mid].key<=x.key)lo=mid+1; else hi=mid; } for(int j=i;j>lo;j--)a[j]=a[j-1]; a[lo]=x; } }\n    // 找第一个key>x.key的位置，使新记录在原有等键之后。从后向前右移，避免覆盖尚未移动的记录。',true],
  [sort(3),'mergeStable','public static void mergeStable(SortRecord[] a,int n,SortRecord[] b,int m,SortRecord[] out)',
    '把 a 的前 n 项和 b 的前 m 项稳定归并到 out 的前 n+m 项。两段已分别按 key 从小到大排列，0≤n,m≤256，可以为空。\n'+record+'同一输入中的相同关键字保持原顺序，两边的关键字相同时先取 a 中的记录。a、b 可以是同一数组，n、m 可以不同，均只读。out 至少有 n+m 项且与输入是不同的数组，结果范围之外不动。要求 O(n+m) 时间，除输出外用 O(1) 辅助空间。'+prefix,
    '    public static void mergeStable(SortRecord[] a,int n,SortRecord[] b,int m,SortRecord[] out) { int i=0,j=0,k=0; while(i<n && j<m) out[k++]=a[i].key<=b[j].key?a[i++]:b[j++]; while(i<n)out[k++]=a[i++]; while(j<m)out[k++]=b[j++]; }',false],
  [sort(4),'mergeSortBottomUp','public static void mergeSortBottomUp(SortRecord[] a,int n,SortRecord[] work)',
    '从每段 1 项开始，两两合并相邻段，每趟将段长加倍，对 a 的前 n 项做稳定排序。0≤n≤1024，key 可以是任意 int，空数组不操作，最后一段没有右段可合并时也要保留。\n'+record+stable+'a、work 是两个不同的数组，work 至少有 n 项，只能改两个数组的前 n 项。work 的这 n 项在返回后内容不限。要求 O(n log(n+1)) 时间、O(n) 辅助空间。'+prefix,
    '    public static void mergeSortBottomUp(SortRecord[] a,int n,SortRecord[] work) { for(int width=1;width<n;width*=2){ for(int l=0;l<n;l+=2*width){ int mid=Math.min(l+width,n),r=Math.min(l+2*width,n),i=l,j=mid,k=l; while(i<mid && j<r)work[k++]=a[i].key<=a[j].key?a[i++]:a[j++]; while(i<mid)work[k++]=a[i++]; while(j<r)work[k++]=a[j++]; } for(int i=0;i<n;i++)a[i]=work[i]; } }',false],
  [sort(5),'isMaxHeap','public static int isMaxHeap(int[] a,int n)',
    '判断 a 的前 n 项按完全二叉树编号后是否构成大根堆，是则返回 1，否则返回 0。空数组和单元素数组都算大根堆。0≤n≤1024，a 至少有 n 项，元素可为任意 int，可以重复。下标从 0 开始，i 的两个孩子为 2i+1 和 2i+2，只检查存在的孩子。不排序、不修改 a。要求 O(n) 时间、O(1) 辅助空间。',
    '    public static int isMaxHeap(int[] a,int n) { for(int i=0;i<n/2;i++){ int l=2*i+1,r=l+1; if(a[i]<a[l] || (r<n && a[i]<a[r])) return 0; } return 1; }',false],
  [sort(6),'heapInsert','public static int heapInsert(int[] a,int n,int value)',
    'a 的前 n 项已构成大根堆，把 value 加到堆中并上滤，返回新长度 n+1。插入后必须保留原有元素和新增元素，接受任意合法的大根堆排列。0≤n≤1023，a 至少有 n+1 项，元素和 value 可为任意 int，可以重复。n=0 时得到只有一个元素的堆。只改前 n+1 项。要求 O(log(n+1)) 时间、O(1) 辅助空间。',
    '    public static int heapInsert(int[] a,int n,int value) { int i=n; while(i>0){ int p=(i-1)/2; if(a[p]>=value)break; a[i]=a[p]; i=p; } a[i]=value; return n+1; }',false],
  [sort(7),'countingSortStable','public static void countingSortStable(SortRecord[] a,int n,int v,int w,SortRecord[] out)',
    '通过统计每个关键字的出现次数和累加定位，把 a 的前 n 项稳定排序到 out 的前 n 项。\n'+record+stable+'0≤n≤1024，v、w 为 int，v≤w。关键字均在 [v,w] 内，R=w−v+1，1≤R≤512。a 只读，out 至少有 n 项，且和 a 是两个不同的数组。允许从各组的起点往后写，或从各组的末尾往前写，只要保持稳定。要求 O(n+R) 时间和 O(n+R) 辅助空间。'+prefix,
    '    public static void countingSortStable(SortRecord[] a,int n,int v,int w,SortRecord[] out) { int[] count=new int[w-v+1]; for(int i=0;i<n;i++)count[a[i].key-v]++; for(int i=1;i<count.length;i++)count[i]+=count[i-1]; for(int i=n-1;i>=0;i--)out[--count[a[i].key-v]]=a[i]; }',false],
  [sort(8),'quickSelect','public static int quickSelect(int[] a,int n,int k)',
    '用快速选择返回 a 的前 n 项中第 k 小的值。1≤n≤1024、1≤k≤n，a 至少有 n 项，元素为任意 int，重复值分别计入。每次划分为小于、等于和大于枢轴的三组。可重排前 n 项，但每种值的个数不能改变，n 项之后不动。在注释中说明知道了等于枢轴的区间后，怎样判断第 k 小落在哪里，以及怎样保证下一步查找范围变小。',
    '    public static int quickSelect(int[] a,int n,int k) { int left=0,right=n,target=k-1; while(left<right){ int pivot=a[left+(right-left)/2],low=left,i=left,high=right; while(i<high){ if(a[i]<pivot){ int x=a[low]; a[low++]=a[i]; a[i++]=x; } else if(a[i]>pivot){ int x=a[--high]; a[high]=a[i]; a[i]=x; } else i++; } if(target<low)right=low; else if(target>=high)left=high; else return pivot; } return a[target]; }\n    // 目标秩在[low,high)内时答案即pivot，否则只继续目标所在侧。非空等键段被一次排除，全相等时也能结束。',true],
  [sort(9),'countInversions','public static long countInversions(int[] a,int n,int[] work)',
    '用归并统计 a 的前 n 项中的严格逆序对，仅当 i<j 且 a[i]>a[j] 才计一次，相等不计。0≤n≤4096，元素为任意 int，返回 long 类型的结果，空数组返回 0。允许对前 n 项重排，也可以保留原顺序，但每种值的个数必须保持不变。a、work 是两个不同的数组且至少各有 n 项，work 的前 n 项在返回后内容不限，两数组的其余部分不动。要求 O(n log(n+1)) 时间、O(n) 辅助空间。',
    '    private static long countPart(int[] a,int[] work,int l,int r) { if(r-l<2)return 0; int mid=l+(r-l)/2; long count=countPart(a,work,l,mid)+countPart(a,work,mid,r); int i=l,j=mid,k=l; while(i<mid && j<r){ if(a[i]<=a[j])work[k++]=a[i++]; else { work[k++]=a[j++]; count+=mid-i; } } while(i<mid)work[k++]=a[i++]; while(j<r)work[k++]=a[j++]; for(i=l;i<r;i++)a[i]=work[i]; return count; }\n    public static long countInversions(int[] a,int n,int[] work) { return countPart(a,work,0,n); }',false]
];
export const javaAlgorithmTaskGuides=Object.fromEntries(definitions.map(([id,methodName,signature,publicStatement,methods,manualReview])=>{
  const initial=signature.includes(' int[] ')?'return new int[2];':signature.includes(' long ')?'return 0L;':signature.includes(' void ')?'':'return 0;';
  return [id,{revision:id===intro(1)||id===sort(8)?3:2,language:'java',testable:true,publicStatement:'实现 '+signature+'。'+publicStatement,
    instruction:'提交完整的Solution类，方法须为public static，不写package或main；可以import标准类及自写辅助方法或辅助类。'+(signature.includes('SortRecord')?'SortRecord由系统提供，请勿重复定义。':'')+(manualReview?'题目要求的分析写在代码注释中。代码测试只核对运行结果，分析部分随作答一并提交评阅。':''),
    signature,methodName,starter:wrap('    '+signature+' {\n        // 在这里完成方法\n        '+initial+'\n    }'),solution:wrap(methods),manualReview}];
}));
