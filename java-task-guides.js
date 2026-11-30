import {javaAlgorithmTaskGuides,javaAlgorithmTypes} from './java-algorithm-task-guides.js';

const minMaxId='P4-structures-1-D-002';
const binaryInsertionId='P4-structures-10-D-002';
const minMax=javaAlgorithmTaskGuides[minMaxId];
const binaryInsertion=javaAlgorithmTaskGuides[binaryInsertionId];
const previousBinaryInsertion={...binaryInsertion,publicStatement:
 '实现 '+binaryInsertion.signature+'。系统提供 '+javaAlgorithmTypes.sortRecord+'。请勿重复定义SortRecord。只按key比较；identity为随记录保存的数据，可为任意int并允许重复，不能用来给等键重新排序。可以移动记录引用，也可复制为字段值相同的新记录，不要求保留同一对象引用。'+
 '采用折半定位和移动记录，对a前n项作稳定插入排序，0≤n≤256，key可为任意int。结果按key非递减，同键记录保持原出现次序，两个字段均须完整保留。只可改写前n项，O(1)额外记录空间；定位每项用O(log(n+1))比较，最坏移动总量O(n²)。在代码注释中说明等键插入位置及右移记录采用所选方向的理由。'+
 '数组下标从0开始，只处理给定的逻辑前缀，数组实际长度可能更大。输入a（归并时a、b）的有效记录前缀均非null；out或work若存在，其元素调用前可为null或任意记录。前缀以外的项不参与排序。除另有说明外，数组对象非null，长度满足题目容量要求。'};

// Public task data only; executable drivers and expected results stay server-side.
export const javaTaskGuides={
 ...javaAlgorithmTaskGuides,
 [minMaxId]:{...minMax,revision:3,
  publicStatement:'编写 public static int[] minMax(int[] a,int n)，求数组 a 前 n 项的最小值和最大值。返回长度为 2 的数组，第一项是最小值，第二项是最大值。1≤n≤1024，a 至少有 n 项，元素可以是任意 int。只查看前 n 项，不修改 a 中的任何元素。初值可以用数组里的实际值，也可以让最小值从 Integer.MAX_VALUE 开始，让最大值从 Integer.MIN_VALUE 开始。不能用 0、9999 等常数来假定输入范围。分析最坏情况下的时间复杂度和辅助空间。',
  explanation:'从实际首元素开始扫描，或用int完整范围的两个边界初始化，均可处理单项、全正、全负和int极值。返回含两个值的定长数组。'},
 [binaryInsertionId]:{...binaryInsertion,revision:3,publicStatement:binaryInsertion.publicStatement.replace(
  '以及逐项右移记录时应按什么方向移动、为什么',
  '以及移动数据时怎样避免盖掉还没移动的记录。允许倒序逐项移动，或使用支持重叠区间的等价操作'
 ),explanation:'右移整个区间时，可从后向前逐项赋值，也可用支持同一数组内重叠搬移的System.arraycopy。解释怎样避免覆盖尚未搬移的记录，并说明上界插入位置。'}
};
export function javaTaskGuide(id,revision=1){
 const latest=javaTaskGuides[id];
 if(latest?.revision===revision)return latest;
 const previous=id===binaryInsertionId?previousBinaryInsertion:javaAlgorithmTaskGuides[id];
 return previous?.revision===revision?previous:undefined;
}
